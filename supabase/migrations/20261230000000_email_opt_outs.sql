-- Owners who asked Repass to stop sending them marketing email, such as the
-- one week reminder (lib/emails/unpaid-followup.ts). Kept by email address,
-- not account, so the choice still holds if they delete their account and
-- sign up again. US rules (CAN-SPAM) require honoring it for good.
-- Only the server (service role) reads or writes it; RLS with no policies
-- keeps it out of reach of owners' own sessions.
create table if not exists email_opt_outs (
  email text primary key check (email = lower(email)),
  opted_out_at timestamptz not null default now()
);

alter table email_opt_outs enable row level security;
