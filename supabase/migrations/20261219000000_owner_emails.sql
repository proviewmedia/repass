-- A record of the one time emails Repass sends to shop owners, such as the
-- reminder a week after signing up for owners who haven't gone live yet.
-- The primary key is what makes each email one per owner: the cron job
-- inserts the row first and only sends if the insert went through, so two
-- runs at once (or a retry) can never send the same email twice.
-- Only the server (service role) reads or writes it; RLS with no policies
-- keeps it out of reach of owners' own sessions.
create table if not exists owner_emails (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  business_id uuid references businesses (id) on delete set null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind)
);

alter table owner_emails enable row level security;
