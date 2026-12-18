-- Each shop owner chooses whether Shopify online orders earn points. Off by
-- default, so only in-store POS sales count until the owner turns it on.
-- Lives on the connection row because it only means something for Shopify.
alter table pos_connections
  add column award_online_orders boolean not null default false;
