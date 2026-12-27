// Checks the database rules against real Postgres holding made-up data
// (scripts/test-db). Nothing outside this process is contacted.

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { runRetention } from "../lib/retention.ts";
import { cleanCode, hasTwoStep, tokenPassedTwoStep } from "../lib/two-step.ts";
import { asRole } from "../scripts/test-db/schema.mjs";
import { ANON_KEY, SERVICE_KEY, startTestServer, totp } from "../scripts/test-db/server.mjs";
import { TEST_PASSWORD } from "../scripts/test-db/seed.mjs";

let server, db, admin, owner, fresh;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const client = () => createClient(server.url, ANON_KEY, options);

before(async () => {
  server = await startTestServer();
  db = server.db;
  [owner, fresh] = server.people;
  admin = createClient(server.url, SERVICE_KEY, options);
});
after(() => server.close());

const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const customersSeen = async (supabase) => (await supabase.from("customers").select("id")).data?.length ?? 0;

test("an owner sees only their own shop's customers", async () => {
  const mine = client();
  await mine.auth.signInWithPassword({ email: owner.email, password: TEST_PASSWORD });
  assert.equal(await customersSeen(mine), 24);
  const other = client();
  await other.auth.signInWithPassword({ email: fresh.email, password: TEST_PASSWORD });
  assert.equal(await customersSeen(other), 0);
  assert.equal(await customersSeen(client()), 0);
});

test("every table has row level security on", async () => {
  const { rows } = await db.query(
    "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity",
  );
  assert.deepEqual(rows, []);
});

test("owners can't read or write the access log, and the server can't edit it", async () => {
  await admin.from("access_log").insert({ actor_type: "owner", actor_id: owner.id, action: "customers.list" });
  for (const sql of ["select * from access_log", "insert into access_log (actor_type, action) values ('owner', 'x')", "delete from access_log"]) {
    await assert.rejects(asRole(db, "authenticated", { sub: owner.id }, (tx) => tx.query(sql)), /permission denied/);
  }
  await assert.rejects(
    asRole(db, "service_role", {}, (tx) => tx.query("update access_log set actor_id = null")),
    /permission denied/,
  );
});

test("the date a shop stopped being live is kept by the database", async () => {
  const since = async () => (await one("select inactive_since from businesses where id = $1", [fresh.businessId])).inactive_since;
  const start = await since();
  assert.ok(start);
  await asRole(db, "authenticated", { sub: fresh.id }, (tx) =>
    tx.query("update businesses set inactive_since = null, name = 'Corner Barber' where id = $1", [fresh.businessId]),
  );
  assert.deepEqual(await since(), start, "an owner can't change it");
  await db.query("update businesses set subscription_status = 'active' where id = $1", [fresh.businessId]);
  assert.equal(await since(), null);
  await db.query("update businesses set subscription_status = 'canceled' where id = $1", [fresh.businessId]);
  assert.ok(await since());
});

test("two-step login: the password alone stops working once it's on", async () => {
  const setup = client();
  await setup.auth.signInWithPassword({ email: owner.email, password: TEST_PASSWORD });
  const { data: factor } = await setup.auth.mfa.enroll({ factorType: "totp", issuer: "Repass Connect" });
  assert.equal(await customersSeen(setup), 24, "starting setup changes nothing");
  const code = totp(factor.totp.secret);
  const wrong = code === "000000" ? "111111" : "000000";
  const bad = await setup.auth.mfa.challengeAndVerify({ factorId: factor.id, code: wrong });
  assert.equal(bad.error.code, "mfa_verification_failed");
  const good = await setup.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  assert.equal(good.error, null);
  assert.equal(await customersSeen(setup), 24);

  const thief = client();
  const { data } = await thief.auth.signInWithPassword({ email: owner.email, password: TEST_PASSWORD });
  assert.equal(hasTwoStep(data.user), true);
  assert.equal(tokenPassedTwoStep(data.session.access_token), false);
  for (const table of ["businesses", "customers", "point_events", "pos_connections", "reward_tiers", "shopify_subscriptions", "clover_subscriptions"]) {
    const { data: rows, error } = await thief.from(table).select("*");
    assert.equal(error, null, table);
    assert.equal(rows.length, 0, table);
  }
  const write = await thief.from("businesses").update({ name: "Stolen" }).eq("id", owner.businessId).select("id");
  assert.equal(write.data.length, 0);

  await thief.auth.mfa.challengeAndVerify({ factorId: factor.id, code: totp(factor.totp.secret) });
  const { data: after2 } = await thief.auth.getSession();
  assert.equal(tokenPassedTwoStep(after2.session.access_token), true);
  assert.equal(await customersSeen(thief), 24);

  await thief.auth.mfa.unenroll({ factorId: factor.id });
});

test("codes are read however they're typed", () => {
  assert.equal(cleanCode("123 456"), "123456");
  assert.equal(cleanCode("123-456"), "123456");
  for (const bad of ["12345", "1234567", "abcdef", "", null]) assert.equal(cleanCode(bad), null);
  assert.equal(tokenPassedTwoStep("not a token"), false);
  assert.equal(tokenPassedTwoStep(undefined), false);
});

test("retention erases what's due and nothing else", async () => {
  const { rows: people } = await db.query("select id from customers where business_id = $1 order by created_at desc", [owner.businessId]);
  const age = (id, days) =>
    db.query("update customers set removed_at = now() - make_interval(days => $2) where id = $1", [id, days]);
  await age(people[0].id, 91);
  await age(people[1].id, 89);

  // A shop that stopped paying 13 months ago, and one that stopped 11 months ago.
  await db.exec("alter table businesses disable trigger track_inactive_since");
  const shop = async (name, months) => {
    const { id } = await one(
      `insert into businesses (owner_user_id, name, slug, subscription_status, inactive_since)
       values ($1, $2, $2, 'canceled', now() - make_interval(months => $3)) returning id`,
      [fresh.id, name, months],
    );
    for (const n of [1, 2]) {
      await db.query(
        "insert into customers (business_id, first_name, email, apple_pass_serial) values ($1, 'Test', $2, $3)",
        [id, `${name}${n}@example.com`, `${name}-${n}`],
      );
    }
    return id;
  };
  const gone = await shop("gone", 13);
  const recent = await shop("recent", 11);
  await db.exec("alter table businesses enable trigger track_inactive_since");

  const card = (serial, voided, days, preview = false) =>
    db.query(
      `insert into apple_passes (serial_number, pass_type_identifier, authentication_token, business_id, spec, spec_hash, voided, is_preview, updated_at)
       values ($1, 'p', 't', $2, '{}', 'h', $3, $5, now() - make_interval(days => $4))`,
      [serial, owner.businessId, voided, days, preview],
    );
  await card("old-off", true, 91);
  await card("new-off", true, 10);
  await card("old-on", false, 400);
  await card("old-preview", true, 400, true);
  await db.query("insert into access_log (at, actor_type, action) values (now() - interval '13 months', 'owner', 'old')");

  const total = async () => (await one("select count(*)::int as n from customers")).n;
  const before = await total();
  const revoked = [];
  const erased = [];
  const run = (dryRun) =>
    runRetention(admin, {
      dryRun,
      revoke: async (row) => {
        // One card can't be turned off: that customer has to wait.
        if (row.apple_pass_serial === "gone-2") throw new Error("Wallet is down (part of the test)");
        revoked.push(row.apple_pass_serial);
      },
      onErased: (id, count) => erased.push([id, count]),
    });

  const dry = await run(true);
  assert.deepEqual(dry, { removedCustomers: 1, inactiveShopCustomers: 2, oldCards: 1, oldAccessLogRows: 1, postponed: 0 });
  assert.equal(await total(), before);
  assert.deepEqual(revoked, []);

  const quiet = console.error;
  console.error = () => {};
  const real = await run(false).finally(() => (console.error = quiet));
  assert.deepEqual(real, { removedCustomers: 1, inactiveShopCustomers: 1, oldCards: 1, oldAccessLogRows: 1, postponed: 1 });
  assert.equal(await total(), before - 2);
  assert.deepEqual(revoked, ["gone-1"]);
  assert.deepEqual(erased, [[owner.businessId, 1], [gone, 1]]);

  const left = async (id) => (await one("select count(*)::int as n from customers where business_id = $1", [id])).n;
  assert.equal(await left(recent), 2);
  assert.equal(await left(owner.businessId), 23);
  assert.ok(await one("select 1 from businesses where id = $1", [gone]), "the shop itself stays");
  assert.equal(await one("select 1 from customers where id = $1", [people[0].id]), undefined);
  assert.equal(await one("select 1 from point_events where customer_id = $1", [people[0].id]), undefined);
  const { rows: cards } = await db.query("select serial_number from apple_passes order by 1");
  assert.deepEqual(cards.map((c) => c.serial_number), ["new-off", "old-on", "old-preview"]);
});
