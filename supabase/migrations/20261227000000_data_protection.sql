-- Data protection: who looked at customer details, when a shop stopped being
-- live (so its customers can be erased later), and two-step login enforced by
-- the database. Additive only: run it BEFORE deploying the code that uses it.

-- 1. Access log ---------------------------------------------------------------
-- One row each time someone opens, changes or erases customer details. Says who
-- and which customer, never the details themselves. No foreign keys, so the
-- record outlives the shop or customer it is about.
create table public.access_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_type text not null check (actor_type in ('owner', 'admin', 'shopify', 'system')),
  -- A login's id, or the store's myshopify.com address for the Shopify app.
  actor_id text,
  action text not null,
  business_id uuid,
  customer_id uuid,
  -- How many customers were shown or erased, for lists and clean ups.
  customer_count integer
);
create index access_log_at_idx on public.access_log (at);
create index access_log_business_idx on public.access_log (business_id, at desc);

-- Only the server writes it, and nothing can edit a row once it is written.
alter table public.access_log enable row level security;
revoke all on public.access_log from anon, authenticated;
revoke update, truncate on public.access_log from service_role;

-- 2. When a shop stopped being live -------------------------------------------
-- Null while a shop is paying or in its free month. lib/retention.ts erases the
-- shop's customers 12 months after this date. A trigger keeps it, so nothing a
-- signed in owner sends can change it.
alter table public.businesses add column inactive_since timestamptz;
update public.businesses set inactive_since = now()
  where subscription_status not in ('active', 'trialing');

create function public.track_inactive_since()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.subscription_status in ('active', 'trialing') then
    new.inactive_since := null;
  elsif tg_op = 'INSERT' then
    new.inactive_since := now();
  else
    new.inactive_since := coalesce(old.inactive_since, now());
  end if;
  return new;
end;
$$;

-- Runs after protect_billing_fields (triggers fire in name order), so it sees
-- the status that will really be saved.
create trigger track_inactive_since
  before insert or update on public.businesses
  for each row execute function public.track_inactive_since();

create index customers_removed_at_idx on public.customers (removed_at) where removed_at is not null;

-- 3. Two-step login -----------------------------------------------------------
-- Someone who turned on two-step login gets nothing from the database with only
-- their password, whichever page or API route is asking. Logins without it work
-- as before.
--
-- Security definer because signed in owners can't read auth.mfa_factors. It
-- takes no input and only ever answers about the caller.
create function public.two_step_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors
      where user_id = auth.uid() and status = 'verified'
    );
$$;
revoke all on function public.two_step_ok() from public, anon;
grant execute on function public.two_step_ok() to authenticated, service_role;

do $$
declare
  t text;
begin
  -- clover_subscriptions is only there once the Clover billing change has run.
  foreach t in array array['businesses', 'customers', 'point_events', 'pos_connections',
    'reward_tiers', 'shopify_subscriptions', 'clover_subscriptions']
  loop
    if to_regclass('public.' || t) is not null then
      execute format(
        'create policy "Two-step login is finished" on public.%I as restrictive for all to authenticated '
        'using ((select public.two_step_ok())) with check ((select public.two_step_ok()))', t);
    end if;
  end loop;
end;
$$;
