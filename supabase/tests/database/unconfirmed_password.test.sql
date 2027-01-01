-- Confirming an address drops the password set before it was confirmed, which may be someone else's
-- (20261231120000_password_after_confirmation.sql). scripts/sign-up-e2e.mjs tests the same through Supabase Auth.
begin;
create extension if not exists pgtap with schema extensions;
set local role postgres;
set local search_path to public, extensions;

select plan(3);

insert into auth.users (id, email, encrypted_password, aud, role) values
  ('55555555-5555-5555-5555-555555555555', 'unconfirmed-password@example.com', 'set-by-anyone', 'authenticated', 'authenticated');

update auth.users set last_sign_in_at = now() where id = '55555555-5555-5555-5555-555555555555';
select is(
  (select encrypted_password::text from auth.users where id = '55555555-5555-5555-5555-555555555555'), 'set-by-anyone',
  'an update that does not confirm the address leaves the password');

update auth.users set email_confirmed_at = now() where id = '55555555-5555-5555-5555-555555555555';
select is(
  (select encrypted_password::text from auth.users where id = '55555555-5555-5555-5555-555555555555'), null,
  'confirming the address drops it');

update auth.users set encrypted_password = 'set-by-the-owner' where id = '55555555-5555-5555-5555-555555555555';
update auth.users set email_confirmed_at = now() + interval '1 day' where id = '55555555-5555-5555-5555-555555555555';
select is(
  (select encrypted_password::text from auth.users where id = '55555555-5555-5555-5555-555555555555'), 'set-by-the-owner',
  'a password set after it stays, also when the address is changed and confirmed again');

select * from finish();
rollback;
