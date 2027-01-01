-- What a customer's request for their data, or to erase it, needs (docs/customer-data.md). Both functions are for the
-- operator, in the SQL editor: they are in the private schema, which the API does not serve, and no API role may call
-- them. There is no down migration.

-- Everything stored about the customer, and about the account with their email: for a request to see or take their data.
-- Not the hashes of their feed tokens, which are a secret and not about them.
create function private.customer_data(p_customer_id text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'customer', to_jsonb(c),
    'account', (
      select jsonb_build_object(
        'email', u.email,
        'created_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at,
        'profile', u.raw_user_meta_data,
        'sessions', (
          select jsonb_agg(jsonb_build_object('created_at', s.created_at, 'ip', s.ip, 'user_agent', s.user_agent))
          from auth.sessions s where s.user_id = u.id))
      from auth.users u where u.email = c.email),
    'access', (select to_jsonb(a) from public.active_subscriptions a where a.customer_id = c.customer_id),
    'subscriptions', (select jsonb_agg(to_jsonb(s)) from public.subscriptions s where s.customer_id = c.customer_id),
    'payments', (select jsonb_agg(to_jsonb(p)) from public.payments p where p.customer_id = c.customer_id),
    'payment_adjustments',
      (select jsonb_agg(to_jsonb(a)) from public.payment_adjustments a where a.customer_id = c.customer_id),
    'vested_entitlements',
      (select jsonb_agg(to_jsonb(v)) from public.vested_entitlements v where v.customer_id = c.customer_id),
    'licences', (select jsonb_agg(to_jsonb(l)) from public.licences l where l.customer_id = c.customer_id),
    'licence_failures', (select jsonb_agg(to_jsonb(f)) from public.licence_failures f where f.customer_id = c.customer_id),
    'feed_tokens',
      (select jsonb_agg(to_jsonb(t) - 'token_hash') from public.feed_tokens t where t.customer_id = c.customer_id),
    'feed_downloads', (
      select jsonb_agg(to_jsonb(d)) from public.feed_downloads d
        join public.feed_tokens t on t.id = d.token_id where t.customer_id = c.customer_id),
    'jobs', (select jsonb_agg(to_jsonb(j)) from public.customer_jobs j where j.customer_id = c.customer_id),
    'unsent_emails', (select jsonb_agg(to_jsonb(e)) from public.unsent_emails e where e.recipient = c.email))
  from public.customers c where c.customer_id = p_customer_id
$$;

-- Erases who the customer is, and keeps what tax law asks for: their payments, under Paddle's id, and what follows from
-- them. Their email becomes a placeholder (it may be neither empty nor shared), which ends their access to everything,
-- vested releases included, since a customer's rows are found by their confirmed email. Refuses while a subscription
-- runs or a notification waits, as either would bring the email back: Paddle erases its copy first.
create function private.erase_customer(p_customer_id text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  old_email text;
begin
  select email into old_email from public.customers where customer_id = p_customer_id for update;
  if not found then
    raise exception 'No customer %', p_customer_id;
  end if;
  if exists (select from public.subscriptions where customer_id = p_customer_id and status <> 'canceled') then
    raise exception 'Customer % has a subscription that is not cancelled: cancel it in Paddle first', p_customer_id;
  end if;
  if exists (select from public.customer_jobs where customer_id = p_customer_id and status = 'pending') then
    raise exception 'Customer % has jobs still to run: try again once /api/jobs has run them', p_customer_id;
  end if;

  delete from auth.users where email = old_email; -- and, with it, their sessions and identities
  delete from public.feed_tokens where customer_id = p_customer_id; -- and the downloads made with them
  delete from public.customer_jobs where customer_id = p_customer_id; -- Paddle's notifications hold names and emails
  delete from public.unsent_emails where recipient = old_email;
  update public.vested_entitlements set note = 'Erased' where customer_id = p_customer_id and note is not null;
  update public.customers
    set email = 'erased+' || p_customer_id || '@invalid', updated_at = now()
    where customer_id = p_customer_id;
end
$$;

revoke all on function private.customer_data(text) from public;
revoke all on function private.erase_customer(text) from public;
