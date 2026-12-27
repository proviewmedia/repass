-- The tables as they were before the first file in migrations/, written out
-- from the live database's structure on 2026-12-27 so a test database can be
-- built from nothing. Structure only: no customer data.
--
-- Never run this on the live project, which already has all of it.
-- scripts/test-db builds a test database from this file plus migrations/, and
-- tests/database.test.mjs checks the result.

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  program_name text,
  logo_url text,
  color_preset text not null default 'dark',
  points_per_action integer not null default 1,
  reward_threshold integer not null default 10,
  reward_description text not null default 'A free reward',
  stripe_customer_id text,
  stripe_subscription_id text,
  subscription_status text not null default 'incomplete',
  created_at timestamptz not null default now(),
  wide_logo_url text,
  icon_url text,
  thumbnail_url text,
  strip_url text,
  sharing_prohibited boolean not null default true,
  preview_serial text,
  review_url text,
  review_platform text not null default 'google'
    check (review_platform in ('google', 'yelp', 'facebook', 'tripadvisor', 'other')),
  review_headline text,
  review_cta text,
  review_footer text,
  review_theme text not null default 'light' check (review_theme in ('light', 'dark')),
  review_show_stars boolean not null default true,
  review_paper text not null default 'letter'
    check (review_paper in ('4x6', '5x7', 'half-letter', '8x10', 'letter', '11x14', 'tabloid'))
);
create index businesses_owner_user_id_idx on public.businesses (owner_user_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  email text,
  phone text,
  points_balance integer not null default 0,
  walletwallet_serial text unique,
  share_url text,
  google_save_url text,
  created_at timestamptz not null default now(),
  last_notification text not null default ' ',
  last_checkin_at timestamptz,
  removed_at timestamptz,
  first_name text not null,
  last_name text,
  phone_normalized text generated always as (
    nullif("right"(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10), '')
  ) stored
);
create index customers_business_id_idx on public.customers (business_id);
create index customers_business_phone_normalized_idx on public.customers (business_id, phone_normalized)
  where phone_normalized is not null;

create table public.point_events (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  delta integer not null,
  resulting_balance integer not null,
  created_at timestamptz not null default now()
);
create index point_events_customer_id_idx on public.point_events (customer_id);
create index point_events_business_id_idx on public.point_events (business_id);

create table public.admins (
  user_id uuid primary key references auth.users(id)
);

alter table public.businesses enable row level security;
alter table public.customers enable row level security;
alter table public.point_events enable row level security;
alter table public.admins enable row level security;

create policy "Owners manage their own business" on public.businesses for all
  using (owner_user_id = auth.uid()) with check (owner_user_id = auth.uid());
create policy "Owners manage their own customers" on public.customers for all
  using (business_id in (select id from public.businesses where owner_user_id = auth.uid()))
  with check (business_id in (select id from public.businesses where owner_user_id = auth.uid()));
create policy "Owners view their own point events" on public.point_events for all
  using (business_id in (select id from public.businesses where owner_user_id = auth.uid()))
  with check (business_id in (select id from public.businesses where owner_user_id = auth.uid()));
create policy "Users can check their own admin status" on public.admins for select
  using (user_id = auth.uid());
