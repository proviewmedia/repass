# Shopify

Repass Connect runs inside the Shopify admin. A paid order from a customer in
the program earns them points, and Shopify bills the store.

## Where we left off (2026-12-27)

Live, and opened inside the real Shopify admin of our own test store (Repass
Test Cafe): every screen loads, saving works, and paid order #1003 added a point.
Version `repass-connect-4` is released with the three privacy webhooks. Steps 1
to 5 are done except uninstalling and an incognito window. Shopify billing is
off. Nothing has been paid.

Release app changes with the Shopify CLI and `shopify.app.toml`, not the form in
the Dev Dashboard, which has no place for the privacy webhooks. Run
`shopify app deploy --no-release` first and compare the new version with the live
one: anything missing from the file is removed from the app.

### What Shopify said about the two risky rules (2026-12-27)

Asked Shopify Partner support by chat (advisor: Ryan; a transcript was to be
emailed to the account). This is support's reading, not a promise: the App Review
team decides.

- **1.1.8, other registers:** Shopify is "not currently accepting apps that
  connect to a POS system outside of Shopify". Our website connects Square and
  Clover, the Shopify app doesn't, so it "does not appear to trigger" the rule.
  Explain the split in the submission: the note is in
  `docs/shopify-listing/listing.md`. Keep other registers out of the app.
- **1.2, billing:** a shop that already pays us through Stripe on the website may
  keep that plan, as long as the app never charges it. The app doesn't: it offers
  no Shopify plan while another plan is active.

### Steps, in order

1. **Deploy** the branch. Nothing changes for anyone yet.
2. **Database:** run `20261224030000_shopify_app.sql`. A trial of the same
   commands on the live database (undone afterwards) worked on 2026-12-24.
3. **Settings in Vercel, Production:** `SHOPIFY_EMBEDDED=on`,
   `SHOPIFY_APP_HANDLE` (step 4), `SHOPIFY_TEST_SHOPS=repass-test-cafe.myshopify.com`.
   Redeploy.
4. **Shopify, Dev Dashboard > Repass > Versions > Create a version**, using
   `shopify.app.toml`: name "Repass Connect", App URL
   `https://repassconnect.com/shopify`, Embed app in Shopify admin **on**, legacy
   install flow **off**, same scopes and privacy webhooks. Release it.
5. **Try it in Repass Test Cafe.** Check: it opens, the side menu works and
   highlights the right page, saving works, an order earns points, uninstalling
   and coming back works. Also try it in a Chrome incognito window.
6. **Protected customer data** (Settings > Access requests): finish the draft
   with the answers in `docs/shopify-listing/listing.md`.
7. **IP allowlist** (rule 3.1.3, required for public apps). Shopify only accepts
   API calls from listed addresses. In organization settings > Network policies,
   allow AWS EC2 for the region our Vercel functions run in, and assign the app.
   Not confirmed that this covers every address Vercel uses. After turning it on,
   run a customer import in the test store: if it fails with a 403, turn the
   policy off and use Vercel's static IPs (paid) instead.
8. **Melvin:** choose Public
   distribution (can't be undone) and pay the one-time $19.
9. **Plan** (Partner Dashboard > Distribution > Manage listing > Pricing): Shopify
   App Pricing, $24.99 every 30 days or monthly, 30 day free trial, welcome link
   `/shopify`. One location per plan, as on our site.
10. **Partner API client** with the Manage apps permission. Then in Vercel:
    `SHOPIFY_APP_ID`, `SHOPIFY_PARTNER_ORG_ID`, `SHOPIFY_PARTNER_API_TOKEN`
    (secret), and last `SHOPIFY_BILLING=on`. Redeploy. Take the test store out of
    `SHOPIFY_TEST_SHOPS` and pick the plan there: it's free on our own test
    stores.
11. **Listing:** text, pictures, review steps and video script are in
    `docs/shopify-listing/`. Add an emergency contact in the Partner account.
12. **Submit.** Once approved, set `SHOPIFY_LISTING_URL`, which switches the
    Connections page from "contact us" to the App Store, and update the pages on
    the website that say Shopify is set up on request.

## What it costs us

Shopify takes 0% of the first $1M we earn, then 15%, plus 2.9% for processing.
$24.99 leaves about $24.27, so Shopify stores pay the same price as everyone else.

## How it works

- `app/shopify` is the page Shopify frames; `public/shopify-app.js` is its
  screens, on Shopify's own components. `app/api/shopify/app` is the only
  endpoint behind them, and `lib/shopify-app.ts` does the work.
- **No log in.** Each request carries an ID token signed by Shopify that names
  the store. The store leads to its shop through `pos_connections`.
- **New stores** answer three questions and get a shop with no owner
  (`businesses.owner_user_id` is empty). Only the server can reach it.
- **Stores that already use us** paste a code from Settings > Connections. It
  lasts 15 minutes. The code goes from our dashboard into Shopify, never the
  other way, so nobody can be tricked into handing over their program by a link.
- **Orders:** `/api/webhooks/shopify` checks the signature, matches the
  customer by email then phone, and awards once per order. POS sales always
  earn. Online orders earn if the store wants: on to start with for stores that
  sign up in Shopify, off for shops that joined an existing program.
- **Billing** (`lib/shopify-billing.ts`): Shopify hosts the plan page, and its
  Partner API says who is paid up. We ask when the app opens, when Shopify sends
  a plan notice, and once a day. If Shopify can't be reached, nobody is closed.
  A shop already paying us another way is left alone.
- **Uninstall** disconnects the store and ends the plan. 48 hours later Shopify
  has us erase it: a shop that only existed in Shopify is deleted with its
  customers; a shop with its own log in keeps its program.
- **Privacy requests:** an erase request deletes that person. A request for a
  copy of their data is emailed to us, to answer within 30 days.
- **Not built:** taking points back after a refund, and redeeming a reward at
  Shopify's checkout. Staff redeem from the Customers screen.
- `/api/shopify/connect` and `/callback` are the older version, for the store
  connected today. With `SHOPIFY_EMBEDDED=on` the first just opens the app in
  Shopify.

## Settings

| Name | Value |
|---|---|
| `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET` | From the app in the Dev Dashboard. Already set |
| `SHOPIFY_EMBEDDED` | `on` opens the app inside Shopify |
| `SHOPIFY_APP_HANDLE` | The app's handle in Shopify |
| `SHOPIFY_TEST_SHOPS` | Test stores that stay open without a plan. Only used once billing is on |
| `SHOPIFY_BILLING` | `on` once steps 9 and 10 are done |
| `SHOPIFY_APP_ID`, `SHOPIFY_PARTNER_ORG_ID`, `SHOPIFY_PARTNER_API_TOKEN` | For asking Shopify who is paid up |
| `SHOPIFY_LISTING_URL` | The App Store page, once it's live |
| `SHOPIFY_AWARD_ONLINE_ORDERS` | Optional. `true` makes online orders earn for every store |

## Testing

`scripts/shopify-test/run.sh` builds the site and checks it against stand-ins
for Shopify and the database. It contacts nothing real.
