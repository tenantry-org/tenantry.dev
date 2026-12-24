-- Table privileges, stated. The migrations before this one relied on Supabase's default privileges, which gave anon,
-- authenticated and service_role every privilege on each new table in public. Supabase no longer sets them on new
-- projects and has announced their removal from existing ones, after which a new table would be out of the service
-- role's reach. This gives every environment the same privileges, whichever defaults its tables were created under:
-- the service role reads and writes everything, a signed-in user reads the tables that have an owner policy, and an
-- anonymous one has nothing. Row level security still decides which rows.
--
-- A migration that adds a table grants what it needs; access_boundaries.test.sql fails without the service role's.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

grant select on
  public.customers,
  public.subscriptions,
  public.active_subscriptions,
  public.licences,
  public.payments,
  public.vested_entitlements
to authenticated;
-- Every column but the token's hash.
grant select (id, customer_id, name, prefix, created_at, last_used_at, revoked_at) on public.feed_tokens
to authenticated;

-- Tables and sequences that later migrations create start with no privileges for the API's roles, everywhere.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
