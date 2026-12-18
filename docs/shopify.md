# Shopify POS

A paid Shopify POS sale with a customer attached awards that customer one
visit's points in Repass Connect, the same way Square, Clover and Stripe do.

## How it works

1. The owner types their store address on Settings > Connections and presses
   Connect Shopify (or opens Repass from their Shopify admin, which lands on
   the same route). `/api/shopify/connect` sends them to Shopify's approval
   screen for `read_orders` and `read_customers`.
2. `/api/shopify/callback` checks Shopify's HMAC and our signed state,
   exchanges the code for an **expiring** offline token (`expiring=1`, required
   for apps created after Dec 1, 2026), subscribes the shop's `ORDERS_PAID` and
   `APP_UNINSTALLED` events to `/api/webhooks/shopify`, and saves the row in
   `pos_connections` (provider `shopify`, `external_merchant_id` = the shop's
   myshopify.com domain, tokens encrypted like the others).
3. `/api/webhooks/shopify` verifies `X-Shopify-Hmac-Sha256` (401 if it fails),
   and on `orders/paid` with `source_name = pos` matches the order's customer
   email, then phone, with `findEnrolledCustomer`, and calls `awardPoints`
   with source `shopify`. The order id is the dedupe key, so Shopify's retries
   never double award.

Choices:

- **In-store always, online by choice.** POS sales always earn. Each owner
  can tick "Online orders earn points too" on the Connections page, saved as
  `pos_connections.award_online_orders` (default off). Setting
  `SHOPIFY_AWARD_ONLINE_ORDERS=true` in Vercel forces it on for every shop.
- **No refund or cancel reversal,** matching Square, Clover and Stripe today.
  An order that is already cancelled when `orders/paid` arrives is skipped.
- **No reward redemption through Shopify discounts yet** (Square has this).
- Tokens last about an hour and refresh with a rotating 90 day refresh token.
  Only the customer import and disconnect use the API; webhooks keep arriving
  even if the refresh token lapses, so points keep awarding. If it lapses,
  import asks the owner to press Reconnect.

## Environment variables (Vercel, Production)

| Name | Value | Type |
|---|---|---|
| `SHOPIFY_CLIENT_ID` | Client ID from the app's Settings in the Dev Dashboard | Config |
| `SHOPIFY_CLIENT_SECRET` | Secret from the same page | Secret |
| `SHOPIFY_AWARD_ONLINE_ORDERS` | Optional override. `true` counts online orders for every shop, whatever each owner chose | Config |

Already set and reused: `NEXT_PUBLIC_APP_URL`, `POS_TOKEN_ENCRYPTION_KEY`,
`SQUARE_OAUTH_STATE_SECRET` (signs OAuth state for every provider).

Migrations: `20261217230000_allow_shopify_pos_provider.sql` (provider check)
and `20261218000000_shopify_award_online_orders.sql` (the owner's online
orders choice).

## Shopify setup (Dev Dashboard, dev.shopify.com)

1. Create the app in the Dev Dashboard (for example "Repass Connect").
2. Create a version with:
   - App URL: `https://repassconnect.com/api/shopify/connect`
   - Embed app in Shopify admin: off
   - Use legacy install flow: on, if the form shows it (Repass installs with the
     authorization code grant)
   - Redirect URL: `https://repassconnect.com/api/shopify/callback`
   - Scopes: `read_orders`, `read_customers`
   - Webhooks API version: `2026-10`
   - Compliance webhooks (customers/data_request, customers/redact,
     shop/redact): `https://repassconnect.com/api/webhooks/shopify`
   Release the version. Shop webhooks for orders and uninstall are created by
   the app itself at connect time, so they don't go here.
3. Settings > Access requests > Protected customer data > Manage: select
   Customer data, plus the Name, Email and Phone fields. Reason: match an
   in-store sale to the shop's loyalty member, and import the shop's customers
   into its loyalty program. Fill in the data protection details and save.
   Without Email and Phone, Shopify blanks them from orders and nothing matches.
4. Copy the Client ID and secret into Vercel (above) and redeploy.
5. Test on a development store: install from the app's Test on store option,
   or type the dev store's myshopify.com address on the Connections page. Ring
   up a sale in the Shopify POS app with a customer attached whose email or
   phone matches a Repass member. (An order made in the Shopify admin has
   `source_name` `shopify_draft_order`, not `pos`, so it won't award unless
   the owner turned on online orders.)
6. For real shops, two ways, chosen once per app and permanent:
   - Custom distribution: an install link for one store (or one Plus
     organization). Each further shop needs its own app. No Shopify review.
     Custom apps created after Nov 20, 2026 need an IP allowlist (Settings >
     IP allowlist) before installing on a store outside the Partner org.
   - Public distribution (listed or unlisted): any number of shops, but
     Shopify reviews the app and paid plans for shops that come from Shopify
     must be billed through Shopify.

## Installing from a link

Shopify sends the owner to the App URL (`/api/shopify/connect?shop=...&hmac=...`).
Signed in to Repass: straight on to Shopify's permission screen, then back to
Connections, connected. Signed out: the login page says they're finishing a
Shopify connection, and after login they continue to the permission screen.
Signed in with no program yet: sent to setup first; the link works again after.
