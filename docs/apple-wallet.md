# In-house Apple Wallet passes

Repass can sign Apple Wallet passes itself under its own Apple developer
account instead of going through WalletWallet. It is off by default: until
`WALLET_PASS_PROVIDER=apple` is set, every code path behaves exactly as before.

## How it works

- `lib/passes.ts` is the single place that issues, updates and revokes a
  customer's card. Call sites no longer talk to WalletWallet directly.
- New cards for a business that uses in-house passes get two passes:
  - an Apple pass Repass signs (`apple_passes` table, serial saved in
    `customers.apple_pass_serial`), and
  - the usual WalletWallet pass (`customers.walletwallet_serial`), kept only so
    Android customers still get a Google Wallet card from WalletWallet.
- The customer's link (`customers.share_url`) becomes
  `<NEXT_PUBLIC_APP_URL>/wallet/<serial>`. That page offers Add to Apple Wallet
  on iPhone and Mac, and Save to Google Wallet on Android.
- Every update sends the full card spec (the same `buildPassBody` output used
  for WalletWallet). An identical spec is a no-op. A changed spec bumps
  `apple_passes.updated_at` and sends an APNs push to every device holding the
  pass. The device then calls the web service below and gets the new pass,
  which shows the "You now have N points" and reward unlocked banners.
- Cards issued before the switch keep updating through WalletWallet. Nothing
  is migrated automatically.
- Revoking (removing a customer) voids the Apple pass, which greys it out in
  Wallet, and deletes the WalletWallet pass as before.

### Card design

One Pass Type ID signs every shop's card. Each pass is a `storeCard` using the
shop's name, program name, color (preset or custom hex), logo, icon and strip
image, and points or stamps display, mapped from the same fields the
dashboard already saves. Uploaded JPEG, WebP and SVG images are converted to
PNG and sized for Wallet with `sharp`. If a shop has no icon, the logo is
used, then a plain square in the card color. `storeCard` has no thumbnail
slot, so the thumbnail image is not used on in-house Apple cards.

Difference from WalletWallet: the points total appears in both the header and
the front of the card, and only the header carries the "You now have %@
points" change message, so one sale produces one banner instead of two.

### Web service (called by Wallet, not by people)

Base URL baked into every pass: `<NEXT_PUBLIC_APP_URL>/api/wallet/apple`
(override with `APPLE_PASS_WEB_SERVICE_BASE_URL`).

| Method | Path | Purpose |
|---|---|---|
| POST | `/v1/devices/:device/registrations/:passType/:serial` | Device registers for pushes (201 new, 200 existing) |
| DELETE | `/v1/devices/:device/registrations/:passType/:serial` | Device unregisters |
| GET | `/v1/devices/:device/registrations/:passType?passesUpdatedSince=tag` | Serials changed since tag (204 if none) |
| GET | `/v1/passes/:passType/:serial` | Latest .pkpass (304 with If-Modified-Since) |
| POST | `/v1/log` | Device error logs, written to server logs |

Register, unregister and get pass require `Authorization: ApplePass <token>`
matching the pass's `authentication_token`.

`GET /api/wallet/apple/download/:serial` is the public download the hosted
page links to.

### Pushes

Apple pass update pushes go to production APNs (`api.push.apple.com`) over
HTTP/2, signed with the same Pass Type ID certificate and key that sign the
pass, with topic set to the Pass Type ID and an empty `{}` payload. No
separate APNs auth key is needed. Pushes only work in production, so test
on a real iPhone against the deployed site.

## Environment variables

Certificates and keys can be pasted as PEM text or as the base64 of the whole
PEM file (easier in Vercel). Never commit them.

| Name | Required | What it is |
|---|---|---|
| `WALLET_PASS_PROVIDER` | no | `walletwallet` (default) or `apple` |
| `APPLE_PASS_PILOT_BUSINESS_IDS` | no | Comma separated business ids. When set, only these shops get in-house Apple cards |
| `APPLE_PASS_TYPE_IDENTIFIER` | yes for apple | The Pass Type ID, e.g. `pass.com.repassconnect.loyalty` |
| `APPLE_TEAM_IDENTIFIER` | yes for apple | 10 character Team ID from the Apple developer Membership page |
| `APPLE_PASS_CERT` | yes for apple | Pass Type ID certificate, PEM |
| `APPLE_PASS_KEY` | yes for apple | Private key for that certificate, PEM |
| `APPLE_PASS_KEY_PASSPHRASE` | no | Only if the key is encrypted |
| `APPLE_WWDR_CERT` | yes for apple | Apple WWDR intermediate certificate (G4), PEM |
| `APPLE_PASS_WEB_SERVICE_BASE_URL` | no | Overrides `NEXT_PUBLIC_APP_URL` for the web service and hosted page |

If `WALLET_PASS_PROVIDER=apple` is set but any required value is missing, the
app quietly keeps using WalletWallet for new cards.

## Setup steps (owner)

1. Apply `supabase/migrations/20261217000000_apple_wallet_passes.sql` to the
   Supabase project **before** deploying this code. It only adds tables and a
   nullable column, so it is safe to apply while the current version is live.
2. Make sure `NEXT_PUBLIC_APP_URL` is `https://repassconnect.com`. It is baked
   into every Apple pass as its update address.
3. In the Apple developer account: Certificates, Identifiers & Profiles,
   Identifiers, add a **Pass Type ID** (for example
   `pass.com.repassconnect.loyalty`).
4. Create a certificate for that Pass Type ID (Keychain Access, Certificate
   Assistant, Request a Certificate from a Certificate Authority, saved to
   disk; upload the request; download the `.cer`). Double click it, then in
   Keychain Access export the certificate with its private key as a `.p12`.
5. Turn the `.p12` into the two PEM values on your Mac:

   ```sh
   openssl pkcs12 -in pass.p12 -clcerts -nokeys -out pass-cert.pem -legacy
   openssl pkcs12 -in pass.p12 -nocerts -nodes -out pass-key.pem -legacy
   base64 -i pass-cert.pem | pbcopy   # paste as APPLE_PASS_CERT
   base64 -i pass-key.pem | pbcopy    # paste as APPLE_PASS_KEY
   ```

6. Download Apple's WWDR G4 intermediate certificate from Apple's Certificate
   Authority page and convert it:

   ```sh
   openssl x509 -inform der -in AppleWWDRCAG4.cer -out wwdr.pem
   base64 -i wwdr.pem | pbcopy        # paste as APPLE_WWDR_CERT
   ```

7. Add the env vars above in Vercel, with `WALLET_PASS_PROVIDER=apple` and
   `APPLE_PASS_PILOT_BUSINESS_IDS` set to a test business first.
8. Test on a real iPhone: join the test business, add the card, award a point
   from the dashboard, and check the lock screen banner and the updated card.
   Then remove the pilot list to turn it on for every shop.

Delete the local `.p12` and `.pem` files once they are in Vercel.
