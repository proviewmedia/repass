-- Shop details shown on the back of the in-house Apple Wallet card, plus one
-- store location so Wallet can suggest the card on the lock screen near the
-- shop. All optional; nothing changes for a shop that leaves them blank.
alter table public.businesses
  add column if not exists card_website_url text,
  add column if not exists card_phone text,
  add column if not exists card_reward_terms text,
  add column if not exists card_address text,
  add column if not exists card_latitude double precision,
  add column if not exists card_longitude double precision;
