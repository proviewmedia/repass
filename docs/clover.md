# Clover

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
  it to earn a point. $24.99 a month per location, first month free.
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

Billing decision before submitting: Clover says all app fees must be charged
through Clover, which keeps 30% (docs.clover.com/dev/docs/billing-for-apps).
On $24.99 that leaves $17.49. Our billing is Stripe only today, so Clover shops
would need Clover's subscription tier plus code to read it.
