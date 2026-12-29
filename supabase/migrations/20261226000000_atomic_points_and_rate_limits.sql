-- Two security fixes.
--
-- 1. Points change in one step inside the database. Before, the app read the
--    balance, worked out the new one in JavaScript and wrote it back, so two
--    redemptions sent at the same moment could both pass the balance check and
--    the balance would only drop once (one reward redeemed twice).
--
-- 2. A shared rate limit store. The app's old limits lived in each server's
--    memory, so on Vercel every instance had its own count. This table gives
--    one count for all of them.

create or replace function public.apply_point_delta(
  p_customer_id uuid,
  p_business_id uuid,
  p_delta integer,
  p_source text,
  p_external_event_id text default null,
  p_last_checkin_at timestamptz default null
)
returns table (old_balance integer, new_balance integer, duplicate boolean)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_new integer;
begin
  begin
    update public.customers c
       set points_balance = c.points_balance + p_delta,
           last_checkin_at = coalesce(p_last_checkin_at, c.last_checkin_at)
     where c.id = p_customer_id
       and c.business_id = p_business_id
       and c.points_balance + p_delta >= 0
    returning c.points_balance into v_new;

    if v_new is null then
      if not exists (select 1 from public.customers where id = p_customer_id and business_id = p_business_id) then
        raise exception 'customer_not_found' using errcode = 'P0002';
      end if;
      raise exception 'insufficient_points' using errcode = 'P0001';
    end if;

    -- A retried webhook carries the same external id and hits the unique
    -- index here. The block then rolls back the balance change with it.
    insert into public.point_events (customer_id, business_id, delta, resulting_balance, source, external_event_id)
    values (p_customer_id, p_business_id, p_delta, v_new, p_source, p_external_event_id);
  exception
    when unique_violation then
      return query
        select c.points_balance, c.points_balance, true
          from public.customers c
         where c.id = p_customer_id;
      return;
  end;

  return query select v_new - p_delta, v_new, false;
end;
$$;

-- Callers: the service role (webhooks, public check in) and signed in owners
-- through RLS (the dashboard's "Add a point"). Never the public.
revoke all on function public.apply_point_delta(uuid, uuid, integer, text, text, timestamptz) from public, anon;
grant execute on function public.apply_point_delta(uuid, uuid, integer, text, text, timestamptz) to authenticated, service_role;

create table if not exists public.rate_limits (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);

-- No policies: only the service role reads or writes this table.
alter table public.rate_limits enable row level security;

create or replace function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.rate_limits as r (key, count, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update
    set count = case when r.reset_at <= now() then 1 else r.count + 1 end,
        reset_at = case when r.reset_at <= now() then now() + make_interval(secs => p_window_seconds) else r.reset_at end
  returning count into v_count;

  -- Old rows are cleared now and then so the table stays small.
  if random() < 0.01 then
    delete from public.rate_limits where reset_at < now() - interval '1 day';
  end if;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
