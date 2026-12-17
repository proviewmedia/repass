-- Shopify POS joins Square, Clover and Stripe. A Shopify connection stores the
-- shop's myshopify.com domain as external_merchant_id, and expiring offline
-- tokens (1 hour access, rotating refresh), so the token columns are used.
alter table pos_connections
  drop constraint pos_connections_provider_check,
  add constraint pos_connections_provider_check check (provider in ('square', 'clover', 'stripe', 'shopify'));
