// A small stand-in for Supabase: the REST and login endpoints the site uses, in
// front of the throwaway database from schema.mjs. Requests run as the same
// roles Supabase uses, so the owner rules really apply. Local and tests only:
// passwords are stored as typed and every key here is made up.

import http from "node:http";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { asRole, createTestDb } from "./schema.mjs";
import { seed } from "./seed.mjs";

export const ANON_KEY = "test-anon-key";
export const SERVICE_KEY = "test-service-key";
const JWT_SECRET = randomBytes(32);

const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const sign = (text) => createHmac("sha256", JWT_SECRET).update(text).digest("base64url");
function makeToken(claims) {
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}`;
  return `${body}.${sign(body)}`;
}
function readToken(token) {
  const [h, p, s] = String(token || "").split(".");
  if (!s || sign(`${h}.${p}`) !== s) return null;
  const claims = JSON.parse(Buffer.from(p, "base64url").toString());
  return claims.exp > Date.now() / 1000 ? claims : null;
}

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const newSecret = () => [...randomBytes(32)].map((b) => BASE32[b % 32]).join("");
/** The code an authenticator app would show for this secret. */
export function totp(secret, at = Date.now()) {
  let bits = "";
  for (const c of secret) bits += BASE32.indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  const offset = mac[19] & 15;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    Object.assign(this, { status, code });
  }
}

// ------------------------------------------------------------ PostgREST subset

const ident = (name) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new HttpError(400, "PGRST100", `Unsupported name: ${name}`);
  return `"${name}"`;
};

/** Splits on commas that aren't inside brackets or quotes. */
function splitTop(text) {
  const out = [];
  let depth = 0;
  let quoted = false;
  let current = "";
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    if (!quoted && c === "(") depth++;
    if (!quoted && c === ")") depth--;
    if (c === "," && depth === 0 && !quoted) {
      out.push(current);
      current = "";
    } else current += c;
  }
  if (current) out.push(current);
  return out;
}

async function relation(tx, from, to) {
  const { rows } = await tx.query(
    `select conrelid::regclass::text as child, a.attname as child_col, b.attname as parent_col
     from pg_constraint c
     join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     join pg_attribute b on b.attrelid = c.confrelid and b.attnum = c.confkey[1]
     where contype = 'f' and ((conrelid = $1::regclass and confrelid = $2::regclass)
       or (conrelid = $2::regclass and confrelid = $1::regclass))`,
    [`public.${from}`, `public.${to}`],
  );
  if (rows.length !== 1) throw new HttpError(400, "PGRST200", `No single link between ${from} and ${to}`);
  return { ...rows[0], many: rows[0].child === to };
}

function condition(column, expression, params) {
  let negate = "";
  if (expression.startsWith("not.")) {
    negate = "not ";
    expression = expression.slice(4);
  }
  const dot = expression.indexOf(".");
  const op = expression.slice(0, dot);
  let value = expression.slice(dot + 1);
  if (op === "is") {
    if (!["null", "true", "false"].includes(value)) throw new HttpError(400, "PGRST100", `is.${value}`);
    return `${negate}(${column} is ${value})`;
  }
  if (op === "in") {
    const items = splitTop(value.slice(1, -1)).map((v) => v.replace(/^"|"$/g, ""));
    return `${negate}(${column}::text in (${items.map((v) => `$${params.push(v)}`).join(",") || "null"}))`;
  }
  if (/^".*"$/.test(value)) value = value.slice(1, -1);
  const symbol = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike" }[op];
  if (!symbol) throw new HttpError(400, "PGRST100", `Unsupported filter: ${op}`);
  return `${negate}(${column} ${symbol} $${params.push(value)})`;
}

const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
function whereClause(query, params, extra = []) {
  const parts = [...extra];
  for (const [key, value] of query) {
    if (RESERVED.has(key)) continue;
    if (key === "or") {
      const any = splitTop(value.slice(1, -1)).map((p) => {
        const dot = p.indexOf(".");
        return condition(`t.${ident(p.slice(0, dot))}`, p.slice(dot + 1), params);
      });
      parts.push(`(${any.join(" or ")})`);
    } else parts.push(condition(`t.${ident(key)}`, value, params));
  }
  return parts.length ? `where ${parts.join(" and ")}` : "";
}

async function selectList(tx, table, select) {
  const columns = [];
  const required = [];
  for (const item of splitTop((select || "*").replace(/\s+/g, ""))) {
    const embed = item.match(/^(\w+)(!inner)?\((.*)\)$/);
    if (!embed) {
      columns.push(item === "*" ? "t.*" : `t.${ident(item)}`);
      continue;
    }
    const [, other, inner, wanted] = embed;
    const link = await relation(tx, table, other);
    const on = link.many
      ? `o.${ident(link.child_col)} = t.${ident(link.parent_col)}`
      : `o.${ident(link.parent_col)} = t.${ident(link.child_col)}`;
    const cols = splitTop(wanted).map((c) => (c === "*" ? "o.*" : `o.${ident(c)}`)).join(",");
    const source = `(select ${cols} from public.${ident(other)} o where ${on}) x`;
    columns.push(
      link.many
        ? `(select coalesce(json_agg(row_to_json(x)), '[]') from ${source}) as ${ident(other)}`
        : `(select row_to_json(x) from ${source}) as ${ident(other)}`,
    );
    if (inner) required.push(`exists (select 1 from public.${ident(other)} o where ${on})`);
  }
  return { columns: columns.join(", "), required };
}

async function rest(db, { role, claims, method, table, query, body, prefer, single }) {
  return asRole(db, role, claims, async (tx) => {
    const name = `public.${ident(table)}`;
    const params = [];
    const { columns, required } = await selectList(tx, table, query.get("select"));
    const wantsRows = prefer.includes("return=representation");
    // JSON keeps timestamps and numbers in the shape PostgREST sends.
    const asJson = async (sql) =>
      (await tx.query(`${sql.with ?? ""} select coalesce(json_agg(row_to_json(r)), '[]') as rows from (${sql.read}) r`, params))
        .rows[0].rows;
    let rows = [];
    let count = null;

    if (method === "GET" || method === "HEAD") {
      const where = whereClause(query, params, required);
      if (prefer.includes("count=exact")) {
        count = (await tx.query(`select count(*)::int as n from ${name} t ${where}`, params)).rows[0].n;
      }
      const order = splitTop(query.get("order") || "").map((o) => {
        const [column, direction] = o.split(".");
        return `t.${ident(column)} ${direction === "desc" ? "desc" : "asc"}`;
      });
      const limit = query.has("limit") ? `limit ${Number(query.get("limit"))}` : "";
      const offset = query.has("offset") ? `offset ${Number(query.get("offset"))}` : "";
      rows = await asJson({
        read: `select ${columns} from ${name} t ${where} ${order.length ? `order by ${order.join(",")}` : ""} ${limit} ${offset}`,
      });
    } else {
      let change;
      if (method === "POST") {
        const input = Array.isArray(body) ? body : [body];
        const keys = [...new Set(input.flatMap(Object.keys))];
        const cols = keys.map(ident).join(",");
        const conflict = query.get("on_conflict")?.split(",").map(ident);
        const onConflict = !conflict
          ? ""
          : prefer.includes("resolution=ignore-duplicates")
            ? `on conflict (${conflict}) do nothing`
            : `on conflict (${conflict}) do update set ${keys.map((k) => `${ident(k)} = excluded.${ident(k)}`)}`;
        change = `insert into ${name} as t (${cols}) select ${cols} from json_populate_recordset(null::${name}, $${params.push(JSON.stringify(input))}::json) ${onConflict}`;
      } else if (method === "PATCH") {
        const keys = Object.keys(body);
        const from = `json_populate_record(null::${name}, $${params.push(JSON.stringify(body))}::json) n`;
        change = `update ${name} t set ${keys.map((k) => `${ident(k)} = n.${ident(k)}`)} from ${from} ${whereClause(query, params)}`;
      } else if (method === "DELETE") {
        change = `delete from ${name} t ${whereClause(query, params)}`;
      } else throw new HttpError(405, "PGRST117", "Unsupported method");
      if (wantsRows) {
        rows = await asJson({ with: `with t as (${change} returning t.*)`, read: `select ${columns} from t` });
      } else {
        count = (await tx.query(change, params)).affectedRows ?? 0;
        if (!prefer.includes("count=exact")) count = null;
      }
    }

    if (single && (method === "GET" || wantsRows) && rows.length !== 1) {
      throw new HttpError(406, "PGRST116", `${rows.length} rows`);
    }
    return { rows, count, wantsRows };
  });
}

// ----------------------------------------------------------------------- server

/** Starts the stand-in. `port` 0 picks a free one. */
export async function startTestServer({ port = 0, seeded = true } = {}) {
  const db = await createTestDb();
  const people = seeded ? await seed(db) : [];
  const refreshTokens = new Map();

  async function loadUser(id) {
    const { rows } = await db.query("select * from auth.users where id = $1", [id]);
    if (!rows[0]) return null;
    const factors = await db.query(
      "select id, friendly_name, factor_type, status, created_at, updated_at from auth.mfa_factors where user_id = $1 order by created_at",
      [id],
    );
    const at = rows[0].created_at.toISOString();
    return {
      id,
      aud: "authenticated",
      role: "authenticated",
      email: rows[0].email,
      email_confirmed_at: at,
      created_at: at,
      app_metadata: { provider: "email" },
      user_metadata: rows[0].user_metadata,
      factors: factors.rows,
    };
  }
  async function session(userId, aal) {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const refresh = randomUUID();
    refreshTokens.set(refresh, { userId, aal });
    return {
      access_token: makeToken({ sub: userId, role: "authenticated", aud: "authenticated", aal, exp, session_id: refresh }),
      token_type: "bearer",
      expires_in: 3600,
      expires_at: exp,
      refresh_token: refresh,
      user: await loadUser(userId),
    };
  }

  async function auth(path, method, query, body, claims, isService) {
    if (path === "/token" && query.get("grant_type") === "password") {
      const { rows } = await db.query("select id from auth.users where email = $1 and password = $2", [body.email, body.password]);
      if (!rows[0]) throw new HttpError(400, "invalid_credentials", "Invalid login credentials");
      return session(rows[0].id, "aal1");
    }
    if (path === "/token" && query.get("grant_type") === "refresh_token") {
      const known = refreshTokens.get(body.refresh_token);
      if (!known) throw new HttpError(400, "refresh_token_not_found", "Invalid Refresh Token");
      // Turning two-step off drops the session back to the first level.
      const user = await loadUser(known.userId);
      const verified = user?.factors.some((f) => f.status === "verified");
      return session(known.userId, verified ? known.aal : "aal1");
    }
    if (path.startsWith("/admin/users")) {
      if (!isService) throw new HttpError(403, "not_admin", "User not allowed");
      const id = path.split("/")[3];
      if (id && method === "DELETE") {
        await db.query("delete from auth.users where id = $1", [id]);
        return {};
      }
      if (id) return loadUser(id);
      const { rows } = await db.query("select id from auth.users order by created_at");
      return { users: await Promise.all(rows.map((r) => loadUser(r.id))), aud: "authenticated" };
    }

    const user = claims?.sub ? await loadUser(claims.sub) : null;
    if (!user) throw new HttpError(401, "session_not_found", "Auth session missing!");
    if (path === "/logout") return null;
    const verified = user.factors.some((f) => f.status === "verified");
    if (path === "/user" && method === "GET") return user;
    if (path === "/user" && method === "PUT") {
      if (body.password) {
        if (verified && claims.aal !== "aal2") throw new HttpError(401, "insufficient_aal", "AAL2 session is required");
        await db.query("update auth.users set password = $2 where id = $1", [user.id, body.password]);
      }
      if (body.data) {
        await db.query("update auth.users set user_metadata = user_metadata || $2::jsonb where id = $1", [user.id, JSON.stringify(body.data)]);
      }
      return loadUser(user.id);
    }
    if (path === "/factors" && method === "POST") {
      if (verified && claims.aal !== "aal2") throw new HttpError(401, "insufficient_aal", "AAL2 required to enroll a new factor");
      const secret = newSecret();
      const { rows } = await db.query(
        "insert into auth.mfa_factors (user_id, friendly_name, secret) values ($1, $2, $3) returning id",
        [user.id, body.friendly_name ?? null, secret],
      );
      const uri = `otpauth://totp/${encodeURIComponent(`${body.issuer}:${user.email}`)}?secret=${secret}&issuer=${encodeURIComponent(body.issuer)}`;
      return { id: rows[0].id, type: "totp", friendly_name: body.friendly_name, totp: { qr_code: "<svg/>", secret, uri } };
    }
    const [, , factorId, step] = path.split("/");
    if (path.startsWith("/factors/")) {
      const { rows } = await db.query("select * from auth.mfa_factors where id = $1 and user_id = $2", [factorId, user.id]);
      const factor = rows[0];
      if (!factor) throw new HttpError(404, "mfa_factor_not_found", "Factor not found");
      if (method === "DELETE") {
        if (factor.status === "verified" && claims.aal !== "aal2") throw new HttpError(401, "insufficient_aal", "AAL2 required");
        await db.query("delete from auth.mfa_factors where id = $1", [factorId]);
        return { id: factorId };
      }
      if (step === "challenge") return { id: randomUUID(), type: "totp", expires_at: Math.floor(Date.now() / 1000) + 300 };
      if (step === "verify") {
        if (![0, -30000, 30000].some((d) => totp(factor.secret, Date.now() + d) === body.code)) {
          throw new HttpError(422, "mfa_verification_failed", "Invalid TOTP code entered");
        }
        await db.query("update auth.mfa_factors set status = 'verified' where id = $1", [factorId]);
        return session(user.id, "aal2");
      }
    }
    throw new HttpError(404, "not_found", `The test server has no ${method} ${path}`);
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks);
    const send = (status, data, headers = {}) => {
      res.writeHead(status, { "content-type": "application/json", ...headers });
      res.end(data === undefined || data === null || req.method === "HEAD" ? "" : JSON.stringify(data));
    };
    try {
      const bearer = (req.headers.authorization || "").replace(/^Bearer /, "");
      const isService = bearer === SERVICE_KEY;
      const claims = readToken(bearer);
      if (url.pathname.startsWith("/storage/v1/")) return send(200, { Key: "test", Id: "test" });
      const body = raw.length ? JSON.parse(raw) : {};
      if (url.pathname.startsWith("/auth/v1/")) {
        return send(200, (await auth(url.pathname.slice(8), req.method, url.searchParams, body, claims, isService)) ?? {});
      }
      if (url.pathname.startsWith("/rest/v1/")) {
        const single = (req.headers.accept || "").includes("pgrst.object");
        const { rows, count, wantsRows } = await rest(db, {
          role: isService ? "service_role" : claims ? "authenticated" : "anon",
          claims: isService ? { role: "service_role" } : claims,
          method: req.method,
          table: url.pathname.slice(9),
          query: url.searchParams,
          body,
          prefer: req.headers.prefer || "",
          single,
        });
        const reading = req.method === "GET" || req.method === "HEAD";
        const headers = { "content-range": `${rows.length ? `0-${rows.length - 1}` : "*"}/${count ?? "*"}` };
        if (!reading && !wantsRows) return send(req.method === "POST" ? 201 : 204, undefined, headers);
        return send(req.method === "POST" ? 201 : 200, single ? rows[0] : rows, headers);
      }
      throw new HttpError(404, "not_found", url.pathname);
    } catch (err) {
      const status = err.status ?? (err.code === "42501" ? 403 : err.code === "23505" ? 409 : 400);
      if (!err.status) console.error(`[test-db] ${req.method} ${url.pathname}: ${err.message}`);
      send(status, { code: err.code, error_code: err.code, message: err.message, msg: err.message });
    }
  });
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  return {
    db,
    people,
    url: `http://127.0.0.1:${server.address().port}`,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await db.close();
    },
  };
}
