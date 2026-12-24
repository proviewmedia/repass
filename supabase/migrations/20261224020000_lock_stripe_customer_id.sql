-- Run only after the checkout that saves stripe_customer_id with the server
-- role is live. Closes the one exception protect_billing_fields left open.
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
    new.subscription_status := 'incomplete';
    new.stripe_customer_id := null;
    new.stripe_subscription_id := null;
    return new;
  end if;

  if new.subscription_status is distinct from old.subscription_status
    or new.stripe_subscription_id is distinct from old.stripe_subscription_id
    or new.stripe_customer_id is distinct from old.stripe_customer_id
  then
    raise exception 'Billing fields can only be changed by the server' using errcode = '42501';
  end if;
  return new;
end;
$$;
