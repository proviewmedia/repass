# In-house Google Wallet cards

Repass can issue its own Google Wallet loyalty cards through the Google
Wallet REST API, the counterpart to the in-house Apple cards in
`docs/apple-wallet.md`. It is off unless `GOOGLE_WALLET_ENABLED=true`, and
WalletWallet keeps making the Google card whenever it is off, not fully set
up, or a Google call fails.

## How it works

- One **loyalty class** per shop (`<issuer id>.repass_shop_<business id>`):
  name, program name, logo, banner, color, rewards list, terms, address,
  website, phone, review link and store location. Changing Card design or
  Rewards updates the class once and every card of the shop changes with it.
- One **loyalty object** per customer (`<issuer id>.repass_card_<customer id>`):
  points or stamps (`2/5`), the next reward line, the QR code (the customer
  id, same as Apple and WalletWallet), stamp circles as the card's picture,
  and the shop's latest message, which Google shows as a notification.
- The object is created through the API first, then the customer gets a
  signed "Save to Google Wallet" link (`pay.google.com/gp/v/save/...`),
  stored in `customers.google_save_url`. The object id is stored in
  `customers.google_wallet_object_id`.
- Points changes patch the object right away, so the card in Google Wallet
  updates live.
- Pictures are served by `/api/wallet/google/image/<business id>/<kind>`,
  which converts uploads to PNG at Google's sizes and draws the stamps and
  the letter logo.
- With Apple and Google both in house, no WalletWallet pass is made. The
  customer link is Repass's own `/wallet/<serial>` page, which shows Add to
  Apple Wallet on iPhone and Save to Google Wallet on Android.

Code: `lib/google-wallet/` (config, API client, layout, cards) and
`lib/passes.ts`.

## Env vars (Vercel)

| Name | Value |
| --- | --- |
| `GOOGLE_WALLET_ENABLED` | `true` to turn it on. Anything else keeps WalletWallet for Google. |
| `GOOGLE_WALLET_ISSUER_ID` | The Issuer ID from the Google Pay and Wallet Console. |
| `GOOGLE_WALLET_SERVICE_ACCOUNT_KEY` | The whole service account JSON key file, pasted as is (or its base64). Mark it Secret. |
| `GOOGLE_WALLET_PILOT_BUSINESS_IDS` | Optional. Comma separated business ids, to try it on a few shops first. Remove it to turn it on for all shops. |

`NEXT_PUBLIC_APP_URL` must be the public site (`https://repassconnect.com`),
because Google fetches card pictures from it.

Nothing secret is logged: a missing or unreadable value logs only its name.

## Setup

1. In Google Cloud Console, create a project (for example "Repass Wallet").
2. In that project, open APIs and Services, then Library, search for
   "Google Wallet API" and press Enable.
3. Open IAM and Admin, then Service accounts, and create a service account
   (for example "repass-wallet"). It needs no roles.
4. Open the new service account, go to Keys, press Add key, then Create new
   key, pick JSON and download the file. Keep it private.
5. In the Google Pay and Wallet Console, open Google Wallet API, then Users,
   and invite the service account's email (it ends in
   `iam.gserviceaccount.com`) with Developer access.
6. While the issuer account is in demo mode, only test accounts can save
   cards, so add the Google account used on the Android test phone there too.
7. In Vercel, add the env vars above, with the pilot list set to one test
   shop, and redeploy.
8. Apply the migration `20261217220000_google_wallet_cards.sql`.
9. Add a test customer, open the card link on the Android phone and save it.
   Then add a point and check that the card updates.
10. Once a test card works, press Request publishing access in the console.
    After Google approves it, any customer can save cards.
