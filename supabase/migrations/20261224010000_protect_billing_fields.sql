-- Shop owners may edit their own row in businesses, which included the fields
-- that say whether the shop has paid. This keeps those for the server only
-- (service role, used by the Stripe and Clover code).
--
-- Not security definer on purpose: current_user has to be the caller's role.
create or replace function public.protect_billing_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- A new shop always starts unpaid, whatever was sent.
    new.subscription_status := 'incomplete';
    new.stripe_customer_id := null;
    new.stripe_subscription_id := null;
    return new;
  end if;

  if new.subscription_status is distinct from old.subscription_status
    or new.stripe_subscription_id is distinct from old.stripe_subscription_id
    -- Filling in an empty customer id is still allowed: the checkout that was
    -- live when this shipped does that as the owner. The next migration ends it.
    or (old.stripe_customer_id is not null
        and new.stripe_customer_id is distinct from old.stripe_customer_id)
  then
    raise exception 'Billing fields can only be changed by the server' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_billing_fields on public.businesses;
create trigger protect_billing_fields
  before insert or update on public.businesses
  for each row execute function public.protect_billing_fields();
