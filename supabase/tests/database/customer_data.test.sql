-- A customer's request for their data, or to erase it (docs/customer-data.md): the export holds every table about them,
-- and erasing leaves their payments and nothing that says who they are. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local role postgres;
set local search_path to public, extensions;

select plan(16);

insert into auth.users (id, email, email_confirmed_at, aud, role, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'alice@example.com', now(), 'authenticated', 'authenticated', '{"user_name": "alice"}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'bob@example.com', now(), 'authenticated', 'authenticated', null);
insert into auth.sessions (id, user_id, ip, user_agent, created_at) values
  (gen_random_uuid(), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '192.0.2.7', 'Firefox', now());
insert into public.customers (customer_id, email) values
  ('ctm_alice', 'alice@example.com'), ('ctm_bob', 'bob@example.com');
insert into public.subscriptions (subscription_id, status, customer_id) values ('sub_alice', 'active', 'ctm_alice');
insert into public.active_subscriptions (customer_id, access_status) values ('ctm_alice', 'lapsed');
insert into public.licences (customer_id, jwt) values ('ctm_alice', 'alice-licence');
insert into public.payments (
  transaction_id, customer_id, subscription_id, origin, price_id, billing_interval, billing_frequency,
  period_starts_at, period_ends_at, subtotal, discount, total, currency_code, completed_at, last_event_at
) values
  ('txn_alice', 'ctm_alice', 'sub_alice', 'web', 'pri_1', 'month', 1, '2027-01-01', '2027-02-01', 2500, 0, 2500, 'GBP', now(), now());
insert into public.vested_entitlements (customer_id, kind, started_at, vested_through, status, confirmed_at, note) values
  ('ctm_alice', 'operator', '2026-01-01', '2027-01-01', 'confirmed', now(), 'Alice asked for it');
insert into public.feed_tokens (customer_id, name, token_hash, prefix) values
  ('ctm_alice', 'laptop of Alice', encode(sha256('tpf_alice'), 'hex'), 'tpf_alic'), ('ctm_bob', 'CI', encode(sha256('tpf_bob'), 'hex'), 'tpf_bob_');
insert into public.customer_jobs (id, kind, customer_id, occurred_at, event_type, payload, status) values
  ('evt_1', 'paddle_event', 'ctm_alice', now(), 'customer.created', '{"data": {"email": "alice@example.com"}}', 'done'),
  ('evt_2', 'paddle_event', 'ctm_alice', now(), 'customer.updated', '{"data": {"email": "alice@example.com"}}', 'pending');
insert into public.unsent_emails (kind, recipient, subject, html, idempotency_key) values
  ('customer', 'alice@example.com', 'Welcome', '<p>Hello</p>', gen_random_uuid());

-- The export.
select is_empty(
  $$select table_name::text from information_schema.columns
    where table_schema = 'public' and column_name = 'customer_id' and table_name <> 'customers'
      and not private.customer_data('ctm_alice') ? replace(replace(table_name, 'customer_jobs', 'jobs'), 'active_subscriptions', 'access')$$,
  'the export has every table with a customer: add a new one to private.customer_data, and to erase_customer if it says who they are');
select is(private.customer_data('ctm_alice') #>> '{account,profile,user_name}', 'alice', 'what GitHub said of them');
select is(private.customer_data('ctm_alice') #>> '{account,sessions,0,ip}', '192.0.2.7', 'the addresses they signed in from');
select unalike(private.customer_data('ctm_alice')::text, '%' || encode(sha256('tpf_alice'), 'hex') || '%', 'not the hash of a feed token');
select unalike(private.customer_data('ctm_alice')::text, '%bob%', 'and nothing of another customer');

-- Erasing.
select throws_like($$select private.erase_customer('ctm_nobody')$$, 'No customer%', 'an unknown customer is refused');
select throws_like($$select private.erase_customer('ctm_alice')$$, '%not cancelled%', 'a running subscription is refused');
update public.subscriptions set status = 'canceled' where customer_id = 'ctm_alice';
select throws_like($$select private.erase_customer('ctm_alice')$$, '%jobs still to run%', 'a waiting notification is refused');
update public.customer_jobs set status = 'done' where customer_id = 'ctm_alice';
select lives_ok($$select private.erase_customer('ctm_alice')$$, 'then they are erased');

select unalike(private.customer_data('ctm_alice')::text, '%alice@example.com%', 'no row has their email');
select unalike(private.customer_data('ctm_alice')::text, '%Alice%', 'or a text about them');
select is_empty($$select 1 from auth.users where email = 'alice@example.com'$$, 'their account is gone');
select is_empty($$select 1 from public.feed_tokens where customer_id = 'ctm_alice'$$, 'with their feed tokens');
select is_empty($$select 1 from public.unsent_emails where recipient = 'alice@example.com'$$, 'and the emails still to be sent to them');
select results_eq($$select transaction_id from public.payments where customer_id = 'ctm_alice'$$, $$values ('txn_alice'::text)$$,
  'their payments are kept');
select results_eq($$select customer_id, email from public.customers where customer_id in ('ctm_alice', 'ctm_bob') order by 1$$,
  $$values ('ctm_alice'::text, 'erased+ctm_alice@invalid'::text), ('ctm_bob', 'bob@example.com')$$,
  'under an address nobody has, and another customer is untouched');

select * from finish();
rollback;
