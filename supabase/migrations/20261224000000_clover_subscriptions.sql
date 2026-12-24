-- Shops that pay for Repass Connect through the Clover App Market.
-- Clover charges them; lib/clover-billing.ts asks Clover for the status and
-- records it here. Run this before setting CLOVER_BILLING=on.
create table if not exists clover_subscriptions (
  business_id uuid primary key references businesses (id) on delete cascade,
  -- Unique: one Clover subscription covers one shop.
  merchant_id text not null unique,
  status text not null,
  -- True while Clover is what keeps this shop open. False when the shop was
  -- already paying through Stripe, so Clover's status is only noted.
  is_payer boolean not null default false,
  billing_starts_at timestamptz,
  checked_at timestamptz not null default now()
);

alter table clover_subscriptions enable row level security;

-- Owners can see their own row. Only the server (service role) writes it.
create policy "Owners read their own clover subscription"
  on clover_subscriptions for select
  using (business_id in (select id from businesses where owner_user_id = auth.uid()));
