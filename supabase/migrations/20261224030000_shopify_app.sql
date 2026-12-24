-- For the version of Repass Connect that runs inside the Shopify admin.
-- Run before SHOPIFY_EMBEDDED or SHOPIFY_BILLING is turned on.

-- A shop that signs up inside Shopify has no Repass Connect log in: Shopify
-- says who they are. Every owner rule compares owner_user_id with auth.uid(),
-- and an empty owner never matches, so only the server can reach such a shop.
alter table public.businesses alter column owner_user_id drop not null;

-- What Shopify says about each store's plan. Written by the server only.
create table if not exists public.shopify_subscriptions (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  shop text not null unique,
  shop_gid text not null,
  status text not null,
  is_payer boolean not null default false,
  checked_at timestamptz not null default now()
);

alter table public.shopify_subscriptions enable row level security;

create policy "Owners view their own shopify subscription"
  on public.shopify_subscriptions for select
  using (business_id in (select id from public.businesses where owner_user_id = auth.uid()));

-- One store feeds one shop, held by the database and not only by our checks.
create unique index if not exists pos_connections_active_shopify_store_key
  on public.pos_connections (external_merchant_id)
  where provider = 'shopify' and disconnected_at is null;

-- Which store a connection belongs to decides whose loyalty program opens
-- inside that store's admin, so owners may not write it themselves. They can
-- still disconnect, and choose whether online orders earn points.
--
-- Not security definer on purpose: current_user has to be the caller's role.
create or replace function public.protect_pos_connections()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;
  if tg_op <> 'UPDATE' then
    raise exception 'Connections can only be added or deleted by the server' using errcode = '42501';
  end if;
  if new.disconnected_at is null and old.disconnected_at is not null then
    raise exception 'Connections can only be reopened by the server' using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'disconnected_at' - 'award_online_orders')
    is distinct from (to_jsonb(old) - 'disconnected_at' - 'award_online_orders')
  then
    raise exception 'Connection details can only be changed by the server' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_pos_connections on public.pos_connections;
create trigger protect_pos_connections
  before insert or update or delete on public.pos_connections
  for each row execute function public.protect_pos_connections();
