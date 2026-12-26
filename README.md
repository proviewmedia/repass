# Repass Connect

A digital loyalty card platform for small businesses, live at
[repassconnect.com](https://repassconnect.com). A business signs up, sets a simple points
rule, and its customers get a branded loyalty card in Apple Wallet or Google Wallet, with
no app to download. Points are status only (no cash value); redemption is always a
discount or item the business grants.

Repass is a subscription SaaS: $24.99 a month or $249 a year per location, with a free
first month (a Stripe trial, length set by `STRIPE_TRIAL_DAYS`). Repass signs its own Apple
Wallet passes and issues its own Google Wallet cards, and owns the business dashboard, the
points rules, the customer database, and billing.

## Stack

- **Next.js 15** (App Router, TypeScript, Tailwind): app and marketing site
- **Supabase**: Postgres database and Auth for business owners (RLS scoped per business)
- **Stripe**: subscription billing for owners, plus Stripe Connect for shops that sell
  through Stripe
- **Resend**: transactional email (sender domain repassconnect.com)
- **Apple Wallet and Google Wallet**: cards Repass issues and updates itself
- **POS connections**: Square, Clover, Shopify and Stripe Connect award points on a sale
- **Vercel**: hosting, cron jobs (`vercel.json`), preview builds for every pull request

## How it works

1. A business signs up (`/signup`), sets a points rule (`/onboarding`), and subscribes
   through Stripe Checkout.
2. Their public join page (`/join/[slug]`) lets a customer sign up; this issues the Apple
   and Google cards and shows the official Add to Wallet badges.
3. The dashboard (`/dashboard`) lists customers with an **Add a point** button. A point
   updates the balance in Supabase and pushes a live update to the customer's Wallet pass.
   A connected POS does the same automatically on each sale.
4. Customers can check in themselves from the shop's counter QR code (`/checkin/[slug]`),
   at most once every 12 hours.

## Folders

| Folder | What's in it |
| --- | --- |
| `app/` | Pages, server actions and API routes (`app/api/...`) |
| `lib/` | Business logic: points, passes, POS matching, billing, email |
| `components/` | Shared UI, marketing site pieces, legal pages |
| `supabase/` | Database migrations and auth email templates |
| `docs/` | Setup notes per integration, plus `operations.md` (deploys, rollback, backups) |
| `tests/` | Unit and regression tests (`npm test`) |
| `scripts/` | `smoke.mjs` smoke test, Shopify test helpers, auth email template writer |

## Local setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in what you need. Every setting is
   explained there. Use **test mode** Stripe keys locally, with a test mode price in
   `STRIPE_PRICE_ID`, so you never run a real Checkout.
3. `npm run dev` and open http://localhost:3000

Never commit real keys. `.env*.local` and `*.pem` are ignored by git.

## Checks

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint (Next.js rules) |
| `npm test` | Unit and regression tests, using Node's built in test runner (Node 22 or newer) |
| `npm run build` | Production build, including the TypeScript check |
| `npm run smoke` | Requests key pages from a running copy and checks each answers correctly |

GitHub Actions (`.github/workflows/ci.yml`) runs lint, tests, build and the smoke test on
every pull request and on pushes to main. After a deploy you can smoke test the live
site, which only reads pages:

```
SMOKE_URL=https://repassconnect.com npm run smoke
```

## Deploying

Merging to `main` deploys to production on Vercel. Every pull request gets a preview
build, so group related changes into one pull request to keep builds down. See
`docs/operations.md` for rolling back a bad deploy and for database backups.

## Integration docs

- `docs/apple-wallet.md` and `docs/google-wallet.md`: wallet card setup
- `docs/stripe.md`: Stripe Connect and the Stripe App
- `docs/shopify.md`, `docs/clover.md`: POS connections and their billing switches
- `docs/compliance.md`: data handling notes
