-- In-house Apple Wallet passes (see lib/apple-pass and docs/apple-wallet.md).
-- Additive only: existing WalletWallet columns and behavior are untouched.
-- Apply this BEFORE deploying the code that reads customers.apple_pass_serial.

-- One row per Apple pass Repass has signed. `spec` is the full card spec the
-- pass was last built from; the Wallet web service rebuilds the .pkpass from
-- it on request. `updated_at` is the "last updated" tag Wallet asks about.
create table apple_passes (
  serial_number text primary key,
  pass_type_identifier text not null,
  authentication_token text not null,
  business_id uuid not null references businesses(id) on delete cascade,
  -- No foreign key: the pass is signed before a new customer row is inserted.
  customer_id uuid,
  is_preview boolean not null default false,
  spec jsonb not null,
  spec_hash text not null,
  voided boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index apple_passes_customer_idx on apple_passes (customer_id);
create index apple_passes_preview_idx on apple_passes (business_id) where is_preview;

-- Devices that installed at least one pass, with the push token Wallet gave us.
create table apple_wallet_devices (
  device_library_identifier text primary key,
  push_token text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Which device holds which pass (many to many).
create table apple_wallet_registrations (
  device_library_identifier text not null references apple_wallet_devices(device_library_identifier) on delete cascade,
  pass_type_identifier text not null,
  serial_number text not null references apple_passes(serial_number) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (device_library_identifier, pass_type_identifier, serial_number)
);

create index apple_wallet_registrations_serial_idx on apple_wallet_registrations (serial_number);

-- The customer's in-house Apple pass, alongside walletwallet_serial (which
-- keeps the WalletWallet pass used for Google Wallet).
alter table customers add column apple_pass_serial text unique;

-- Only the server (service role) touches these tables. RLS on with no
-- policies blocks the anon and authenticated roles entirely; auth tokens and
-- push tokens must never reach a browser.
alter table apple_passes enable row level security;
alter table apple_wallet_devices enable row level security;
alter table apple_wallet_registrations enable row level security;
