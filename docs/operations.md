# Operations

How to ship, undo a bad deploy, and protect the data. Keep this current when the setup
changes.

## Environments

| Environment | Where | Notes |
| --- | --- | --- |
| Production | repassconnect.com (Vercel, `main`) | Real Supabase project, live Stripe |
| Preview | A Vercel URL per pull request | No Supabase settings, so signed in pages don't work there |
| Test | `npm run dev:test` | The whole site on your computer with a made-up database |
| Local | `npm run dev` | Your own `.env.local`, Stripe test mode |

### The test database

`npm run dev:test` prints three made-up logins and starts the site against a throwaway
Postgres (`scripts/test-db`). It has the same tables and rules as the live database, built
from `supabase/base_schema.sql` plus every file in `migrations/`, and none of its data. It
starts fresh each time. Email, Stripe, register connections and wallet cards are off.

Use it for trying things out. Never put real customers in it, and don't point `npm run dev`
at the live project to test. `npm test` runs the database rules against the same thing, so a
broken migration fails CI.

A hosted test copy for Vercel previews would need a third Supabase project. The free plan
allows two active projects and both are in use.

## Shipping a change

1. Work on a branch and open one pull request for a group of related changes.
2. Wait for CI (lint, tests, build, smoke test) and the Vercel preview to pass.
3. Merge. Vercel deploys `main` to production.
4. Smoke test production: `SMOKE_URL=https://repassconnect.com npm run smoke`.

Database changes go in `supabase/migrations/` and are applied to the Supabase project
before (or together with) the code that needs them. Prefer changes that old code can
live with (add a column first, drop it in a later release), so a rollback stays safe.

## Rolling back a bad deploy

1. In Vercel, open the repass project, then **Deployments**.
2. Find the last good production deployment, open its menu, and choose
   **Instant Rollback** (or **Promote to Production**). This takes seconds and needs no
   new build.
3. Then fix forward: revert the bad commit on `main` with `git revert`, open a pull
   request, and merge once CI passes. Vercel keeps the rolled back deployment live until
   the next production deploy.
4. If the bad deploy included a database migration, check whether the old code works
   with the new schema before rolling back. If not, write a follow up migration rather
   than editing data by hand.

## Backups

- The Supabase project is on the Free plan, which has no downloadable backups. The Pro
  plan adds daily backups kept for 7 days, and point in time recovery as an add on.
- Until then, take a manual dump before risky changes:
  `pg_dump "$DATABASE_URL" --no-owner -Fc -f repass-$(date +%F).dump`
  (the connection string is in Supabase, Project Settings, Database). Keep it on an
  encrypted disk and **delete it within 7 days**: the privacy notice promises that.
- **Test a restore** at least once: restore the dump into a fresh local Postgres or a
  scratch Supabase project with `pg_restore --no-owner -d "$SCRATCH_URL" file.dump`, then
  check that businesses, customers and point_events have the expected row counts.
- Wallet signing certificates (Apple `.p12`, Google service account key) live outside the
  repo. Keep a copy in a password manager; the Apple pass certificate expires
  Jan 16, 2028.

## Customer data clean up

`/api/cron/data-retention` runs daily and erases customers past the keep-by dates in
`lib/retention.ts`. It erases nothing until `DATA_RETENTION_ENABLED=true` is set in Vercel
Production. Add `?dryRun=1` to see what it would erase.

## Two-step login

Admin pages need it; shop owners can turn it on under Settings, Account. If someone loses
their phone: check it's really them (reply to the email address on the account, and ask
something only they'd know about their shop), then in Supabase open Authentication, Users,
their account, and remove the factor. They can log in with their password and set it up again.

## Who looked at customer details

    select at, actor_type, actor_id, action, business_id, customer_id, customer_count
    from access_log order by at desc limit 100;

## Monitoring

- Logs: Vercel, project repass, **Logs**. Many server errors carry a bracketed prefix
  that names the area (for example `[email]`, `[page error]`), so you can search for them.
- Cron jobs are listed in `vercel.json`. They check `CRON_SECRET`, so set it in
  Production; without it the cron routes are open to anyone.
- Not set up yet: error tracking, uptime checks, and billing alerts. See the launch
  checklist notes in the pull request that added this file.

## Rate limits

`lib/rate-limit.ts` limits the public join, check in by phone, and email my card forms
per visitor. Counts are kept in memory per server instance, which stops bursts but isn't
a hard global limit. Moving the counts to a shared store (Upstash Redis or a Supabase
table) makes it global without changing the callers.
