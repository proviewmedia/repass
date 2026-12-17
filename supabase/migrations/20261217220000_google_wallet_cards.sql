-- In-house Google Wallet loyalty cards: the id of the customer's Google
-- Wallet object, so later point changes update the same card. Null for
-- customers whose Google card comes from WalletWallet. The save link itself
-- keeps living in google_save_url.
alter table public.customers
  add column if not exists google_wallet_object_id text;
