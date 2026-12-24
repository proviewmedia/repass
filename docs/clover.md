# Clover

## Where we left off (2026-12-24)

Waiting on Clover to verify the developer account (submitted 2026-10-08).
Emailed developer-relations@devrel.clover.com on 2026-12-24 from the Clover
login address; the auto reply said January 4, 2027 at the earliest. No answer by
about January 8: reply to that email, then resubmit from Developer Settings
(the owner does this, it accepts Clover's agreement).

- Production app: `15WAC2SCE1VAY`, draft. Addresses, permissions, webhook (App
  and Payments), listing text and categories are saved.
- Billing code: written, off (`CLOVER_BILLING`), never tried on a real payment.
- After verification: bank account, then the $35.99 tier with a 30 day trial.
- Still needed: support phone, icon upload, cover image, screenshots, video.
- Last: submit the app.

One app serves every shop. No app per shop is needed.

## App settings (same in test and production)

| Setting | Value |
|---|---|
| App type | Web app (REST client) |
| Permissions | Read only: Customers, Merchant, Orders, Payments |
| Site URL | `https://repassconnect.com/api/clover/callback` |
| Alternate Launch Path | `/api/clover/connect` |
| Default OAuth Response | Code |
| Webhook URL | `https://repassconnect.com/api/webhooks/clover` |
| Webhook subscriptions | App, Payments |

Changing the webhook URL makes Clover send a verification code to it. The code
is written to the Vercel log; paste it into Clover to finish.

## Market listing

- **Name:** Repass Connect
- **Tagline:** A digital punch card your customers keep in Apple Wallet and Google Wallet.
- **Benefits** (Clover asks for 3 to 5, up to 100 characters each):
  1. Points add themselves when a Clover sale has a known customer on it
  2. Cards live in Apple Wallet and Google Wallet, with no app to download
  3. Customers join by scanning one code at your counter
  4. Bring in your existing Clover customers with one import
- **Description:** Repass Connect gives your shop a digital punch card.
  Customers scan a code at your counter and add your card to Apple Wallet or
  Google Wallet. When you ring up a sale on Clover with the customer attached,
  their point is added for you. You choose the colors, logo, reward, and how
  many visits it takes. Setup: create a Repass Connect account, design your
  card, then connect Clover. A sale needs a customer with an email or phone on
  it to earn a point. $35.99 a month per location, first month free.
- **Privacy policy:** https://repassconnect.com/privacy
- **Terms:** https://repassconnect.com/terms
- **Support:** hello@proviewmedia.co (Clover also asks for a phone number)
- **Icon:** `stripe-app/icon.png`

## Going live

1. Clover approves the production developer account.
2. Create the app on the production side, enter the settings above, and submit
   it with a short video of the whole flow.
3. Once approved, set `CLOVER_APP_ID`, `CLOVER_APP_SECRET`,
   `CLOVER_WEBHOOK_AUTH_CODE` to the production values and
   `CLOVER_ENVIRONMENT=production` in Vercel, then redeploy.

## Billing

Clover's terms (8.2) say every app fee must go through the App Market, and
Clover keeps 30%. The Clover price is **$35.99 a month**, which leaves $25.19.
Clover bills monthly only.

Order to turn it on:

1. Add a bank account in Clover (owner only). Clover then allows paid tiers.
2. Pricing & Distribution: add one tier at $35.99, turn on the 30 day trial,
   and remove the free tier so nobody can install without a plan.
3. Run `supabase/migrations/20261224000000_clover_subscriptions.sql`.
4. Set `CLOVER_BILLING=on` in Vercel with the production keys and redeploy.
   `CLOVER_TEST_MERCHANTS` (comma separated merchant ids) keeps test shops
   open, since Clover doesn't bill them.

How it works: `lib/clover-billing.ts` asks Clover's `billing_info` when a shop
connects, when Clover reports a plan change or uninstall, when the owner opens
Billing, and once a day. A shop already paying through Stripe is left alone.

Not proven yet: a real paid tier has never been read back. Check the amounts
and `billingStartTime` against a real response before the first paying shop.

Still open: Clover's terms (18.6) ask us to delete a shop's data after it
uninstalls, once it has had time to get a copy. That is a manual step today.
