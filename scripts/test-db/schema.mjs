// Builds a throwaway copy of the database inside this process: real Postgres
// (PGlite), the same tables, rules and triggers as the live one, and none of its
// data. Used by tests/ and by the local test server next to this file.

import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const ROOT = new URL("../../supabase/", import.meta.url);

// The parts of Supabase our tables and rules lean on.
const PLATFORM = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text unique,
    password text,
    user_metadata jsonb not null default '{}',
    created_at timestamptz not null default now()
  );
  create table auth.mfa_factors (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    friendly_name text,
    factor_type text not null default 'totp',
    status text not null default 'unverified',
    secret text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

export async function createTestDb() {
  const db = new PGlite();
  await db.exec(PLATFORM);
  await db.exec(await readFile(new URL("base_schema.sql", ROOT), "utf8"));
  const files = (await readdir(new URL("migrations/", ROOT))).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    try {
      await db.exec(await readFile(new URL(`migrations/${file}`, ROOT), "utf8"));
    } catch (err) {
      throw new Error(`${file}: ${err.message}`, { cause: err });
    }
  }
  return db;
}

/** Runs `work` the way Supabase does for a request: as that role, with those token claims. */
export function asRole(db, role, claims, work) {
  if (!["anon", "authenticated", "service_role"].includes(role)) throw new Error(`Unknown role ${role}`);
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims ?? {})]);
    await tx.exec(`set local role ${role}`);
    return work(tx);
  });
}
