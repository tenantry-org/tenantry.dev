-- What a live project holds once Pro is on sale: a customer with a payment and access, a job waiting to run, a release
-- with its package, and a download. scripts/test-live-boundaries.test.sh loads them, not in a transaction, before it
-- runs the deploy job's database test, which must not depend on the project being empty.
create extension if not exists pgtap with schema extensions;
set search_path to public, extensions;

select plan(1);

insert into public.customers (customer_id, email) values ('ctm_live', 'live@customer.example');
insert into public.subscriptions (subscription_id, status, customer_id) values ('sub_live', 'active', 'ctm_live');
insert into public.active_subscriptions (customer_id, access_status) values ('ctm_live', 'active');
insert into public.licences (customer_id, jwt) values ('ctm_live', 'live-licence');
insert into public.offered_prices (price_id) values ('pri_live');
insert into public.payments (
  transaction_id, customer_id, subscription_id, origin, price_id, billing_interval, billing_frequency,
  period_starts_at, period_ends_at, subtotal, discount, total, currency_code, completed_at, last_event_at
) values ('txn_live', 'ctm_live', 'sub_live', 'web', 'pri_live', 'month', 1, '2027-01-01', '2027-02-01', 3900, 0, 3900,
  'GBP', now(), now());
insert into public.customer_jobs (id, kind, customer_id, occurred_at, event_type, payload)
values ('ntf_live', 'paddle_event', 'ctm_live', now(), 'customer.updated', '{"data": {}}');
insert into public.pro_releases (version, major, minor, patch, published_at) values
  ('0.8.0', 0, 8, 0, now()), ('1.0.0', 1, 0, 0, now()), ('1.4.0', 1, 4, 0, now());
insert into public.pro_packages (lower_id, version, package_id, storage_path, size, sha512, nuspec)
values ('tenantry.pro', '1.0.0', 'Tenantry.Pro', 'tenantry.pro/1.0.0/tenantry.pro.1.0.0.nupkg', 1, 'x', '<package/>');
insert into public.feed_tokens (customer_id, name, token_hash, prefix)
values ('ctm_live', 'CI', encode(sha256('tpf_live'), 'hex'), 'tpf_live');
insert into public.feed_downloads (token_id, lower_id, version, client_network)
select id, 'tenantry.pro', '1.0.0', '192.0.2.0/24' from public.feed_tokens;

select is((select count(*)::int from public.payments), 1, 'the live rows are loaded');

select * from finish();
