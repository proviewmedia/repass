# Shops connecting their own Stripe

Separate from our billing (`lib/stripe.ts`). A shop installs the Repass Connect
Stripe App; its completed payments then award points.

Read-only by design. Connect OAuth no longer offers read-only access (it
requires `read_write`), so this is a Stripe App: `stripe-app/stripe-app.json`.

## Flow

1. `/api/stripe-connect/connect` sends the owner to the app's install link.
2. `/api/stripe-connect/callback` checks our signed state, Stripe's install
   signature, the mode, and that the signed-in user owns the shop. It saves the
   Stripe account id. There are no tokens.
3. `/api/webhooks/stripe-connect` gets `payment_intent.succeeded`, matches the
   payer by email then phone, and awards once per payment.

Until the first three settings below exist, the dashboard says to contact us.

## Settings (Vercel, Production)

| Name | Where it comes from |
|---|---|
| `STRIPE_APP_INSTALL_URL` | The app's install link: the external test link first, the public one once approved |
| `STRIPE_APP_SIGNING_SECRET` | The app's signing secret (`absec_...`) |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | The webhook endpoint's signing secret (`whsec_...`) |
| `STRIPE_APP_SECRET_KEY` | Only if the app lives in a different Stripe account from our billing |

## Setup in Stripe

Stripe allows one published app per account.

1. Install the Stripe CLI and its apps plugin, `stripe login`, then run
   `stripe apps upload` in `stripe-app/`.
2. On the app's page, set the external test version and copy its install link.
3. Add a webhook endpoint that listens to **connected accounts**:
   `https://repassconnect.com/api/webhooks/stripe-connect`, events
   `payment_intent.succeeded` and `account.application.deauthorized`.
4. Add the settings above and redeploy.
5. Test with a second Stripe account: connect, pay, see one point, disconnect,
   reconnect, uninstall.
6. Submit for review. Stripe says it answers in 4 business days. After approval
   and publishing, swap in the public install link.
