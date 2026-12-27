# If customer data leaks

Agreed by Melvin on 2026-12-27. Last checked against the code: 2026-12-27.

**In charge:** Melvin Morales.
**Reports come in to:** hello@proviewmedia.co or cuadventuresllc@gmail.com (the
address on the privacy notice). Check both.

The clock starts when we find out. Write that time down first.

## 1. Stop it (first hour)

- Shut off the way in: change the leaked key or password. Keys live in Vercel,
  project repass, Settings, Environment Variables. Redeploy after changing one.
- Change the Supabase service role key first if you aren't sure what leaked. It
  opens the whole database. Then the others: Square, Shopify, Clover, Stripe,
  Resend, Google Wallet, the Apple pass key, `POS_TOKEN_ENCRYPTION_KEY` (every
  shop then has to reconnect its register) and `CRON_SECRET`.
- If a person's account got in: change that password, sign out its sessions, and
  check two-step login is on. The accounts that matter are Vercel, Supabase, both
  GitHub accounts, Shopify, the two email inboxes, and the Repass admin login.
- If a release caused it, roll back (`docs/operations.md`).
- If you can't tell how they got in, take the site offline until you can.

## 2. Keep the evidence (same hour)

- Save the Vercel and Supabase logs right away. They're only kept for a short time.
- Save the access log: who opened customer details, and when.
  `docs/operations.md` has the query. It doesn't show queries made straight on the
  database, so check the Supabase logs too.
- Write down what happened and when. Don't delete anything, and pause the daily
  clean up (`DATA_RETENTION_ENABLED=false`).

## 3. Work out who is affected (first day)

Which shops, which customers, and which details: name, email, phone, points,
or the keys that connect a shop's register. We never hold card numbers.

Backups count too. Supabase's paid plan keeps them 7 days; the free plan has none.

## 4. Tell people (as soon as we know, 72 hours at the latest)

- **Affected shops**, by email. We promise this in the Data Agreement. Say what
  happened, whose details and which ones, what we've done, and what they should do.
- **Shopify, Square, Clover or Stripe**, if data from them or their keys were
  involved. Check their current rules for how fast and where.
- **A lawyer**, the same day we find out. State laws differ on who else must be
  told and by when, including the customers themselves.

> Subject: Your customers' details on Repass Connect
>
> On [date] we found that [what happened]. It affected [number] of your customers.
> The details involved were [name, email, phone, points]. No card numbers were
> involved, because we never hold them.
>
> We have [what we did]. You should [what to do, or "you don't need to do anything"].
> We'll email you again by [date]. Reply to this email to reach me directly.
>
> Melvin Morales, Repass Connect

## 5. Fix it and write it up (within two weeks)

Fix the cause, add a test for it, and add a line below.

## Keeping this current

Read it every December, after any incident, and whenever we add a company that
handles customer data.

| Date | What happened or changed |
| --- | --- |
| 2026-12-27 | Plan agreed. Two-step login, access log and keep-by dates added to it |
