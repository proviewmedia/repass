# Shopify App Store listing

Drafts to paste in. Prices belong only in the pricing section (rule 4.2.3), and
no numbers, reviews or "best" claims anywhere (4.3.3). Don't mention other
registers or our other services (4.4).

**App name:** Repass Connect

**Subtitle:** Loyalty cards in Apple Wallet and Google Wallet

**Introduction (100 max):**
Give customers a loyalty card that lives in their phone's wallet and earns with every purchase.

**Details (500 max):**
Repass Connect runs your loyalty program inside Shopify. Customers scan a code at your counter or open your link, then add your card to Apple Wallet or Google Wallet. There's no app for them to download. When they buy in store with Shopify POS, or online if you want, points go on their card by themselves. Choose your own rewards, colors and logo, and redeem rewards for customers from your Shopify admin.

**Features (80 max each):**
- Loyalty cards for Apple Wallet and Google Wallet, with your logo and color
- Points added automatically from Shopify POS sales and online orders
- Show points or stamps, and set as many rewards as you like
- A printable QR code and link so customers can sign up on their own
- Import your store's customers and redeem rewards from your admin

**Pricing:** $24.99 a month per location, 30 day free trial.

**Category:** Loyalty and rewards. **Language:** English.
**Online store required:** no. **Links:** `https://repassconnect.com/privacy`,
`https://repassconnect.com/terms`. **Support email:** hello@proviewmedia.co

**Pictures:** `app-icon.png` (1200 x 1200), `feature-image.png` and five
screenshots (1600 x 900). The store and people in them are made up. Retake the
screenshots inside the real Shopify admin if anything looks different there.

## Steps for the reviewer

No separate log in is needed.

1. Install the app. It opens in the Shopify admin.
2. Enter a first reward, such as "Free coffee", set Purchases needed to 2, and
   press Start program.
3. Press See plans and choose the plan. You return to the app with a sign up QR
   code and link.
4. Open Customers and add a customer with an email you can read. They get an
   email with a link to their wallet card.
5. In Shopify, create an order for a customer with the same email and mark it
   paid. Within a minute, their points in Customers go up by 1. "Online orders
   earn points too" in Settings must be on, which it is to start with.
6. Do it once more. Open the customer, press Manage, then Redeem Free coffee.
7. Card changes the design and shows a code that puts a sample card on your
   phone. Settings changes how points are earned, and the plan.

## Note for the reviewer

Paste this with the steps. Shopify support suggested it on 2026-12-27.

> This app connects only to Shopify and Shopify POS. It has no connection to any
> other point of sale system, and never shows or offers one. Repass Connect also
> has a separate website where merchants can connect
> Square or Clover. That is not part of this app. A merchant who already has a
> loyalty program on our website can link their Shopify store to it. If they
> already pay us on the website, this app creates no charge for them. Merchants
> who sign up in this app pay only through Shopify.

## Video script (English, about 2 minutes)

Record the test store: install, set up, choose the plan, show the QR code, scan
it with a phone and add the card, ring up a sale in Shopify POS with that
customer, show the points change on the card, redeem the reward, change the card
color, open Settings.

## Protected customer data

Why we ask for each field (the first part of the form):

- **Customer data:** to find which loyalty member placed a paid order and add
  their points.
- **Name:** shown on the member list when the store imports its customers.
- **Email and phone:** matched against the member's own email or phone to find
  whose card gets the points.
- **Address:** not requested.

### Data protection details: draft answers (Dec 30, 2026)

Shopify asks about 9 requirements for any customer data and 7 more because we
ask for name, email and phone. Drafts, checked against the code. Nothing here
has been entered in Shopify. Items marked **Melvin** depend on how he runs
things and stay unanswered until he confirms.

1. **Only the minimum data:** Yes. Scopes are `read_orders` and
   `read_customers`, read only. Fields: name, email, phone. No address. Orders
   are read once to award points and not saved.
2. **Tell merchants what we process and why:** Yes. `/privacy` and
   `/data-agreement` list the data, the reasons and the companies that handle it.
3. **Use it only for those reasons:** Yes. Only to run the store's loyalty
   program: the wallet card, points and rewards. Not sold, not used for ads.
4. **Respect customer consent:** Yes, where it applies. Shoppers join through
   the store's sign up link or are added by the store. The only email they get
   from us is the card they joined for. Importing a store's customers sends
   nothing.
5. **Respect opt outs of data sharing or sale:** Yes. We don't sell or share
   customer data. It goes only to the companies that run the service, listed on
   `/privacy`.
6. **Automated decisions with legal or significant effects:** Not applicable.
   Points are a count of purchases; nothing is decided about a person.
7. **Privacy and data protection agreement with merchants:** Yes, `/data-agreement`,
   part of the Terms merchants accept.
8. **Retention periods:** Yes. Removed customers erased after 90 days, customers
   of shops inactive 12 months erased, access log kept 12 months, deleted
   accounts erased right away, Shopify's erase requests acted on. A daily job
   enforces it (`lib/retention.ts`).
9. **Encrypt at rest and in transit:** Yes. HTTPS everywhere (Vercel); the
   database is encrypted at rest by Supabase; Shopify and register tokens are
   also encrypted by us with AES-256-GCM (`lib/crypto.ts`).
10. **Encrypt backups (Melvin):** On the Supabase Free plan there are no backups
    at all. Supabase Pro keeps 7 days of daily backups, encrypted by Supabase.
    Decide whether to answer for no backups now or move to Pro first.
11. **Test and real data kept apart:** Yes. Tests run on a throwaway local
    database with made up customers (`npm run dev:test`), and Shopify testing
    uses a development store. A few test shops with made up customers do sit in
    the live database.
12. **Data loss prevention:** Yes, basic: secrets only in Vercel, every shop
    walled off by database rules, no customer export button, logs use ids
    instead of contact details, access log. No automated scanning.
13. **Limit staff access (Melvin):** Melvin is the only person with access.
    Admin pages need an admin account and two-step login. Claude can also
    query the live database when Melvin asks (listed in `docs/compliance.md`).
14. **Strong staff passwords (Melvin):** Repass logins need 8 or more
    characters; admin needs two-step login. Answer Yes once two-step login is on
    for Repass admin, GitHub, Supabase, Vercel and Shopify.
15. **Access log:** Yes. `access_log` records who opened, changed or erased
    customer details in the dashboard, admin and Shopify app. It can't be
    edited and is kept 12 months.
16. **Security incident policy:** Yes. `docs/incident-plan.md`, agreed Dec 27,
    2026: stores are told within 72 hours.
