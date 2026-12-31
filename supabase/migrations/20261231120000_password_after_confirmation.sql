-- A password set before the address was confirmed belongs to whoever typed it, who need not own the address. Supabase
-- Auth keeps the first one: when someone signs up with another person's address, and that person later signs up and
-- confirms, the account they confirmed still has the stranger's password, who could then read their licence key and
-- create feed tokens. So confirming an address drops the password, and the site asks for one afterwards
-- (src/app/set-password), in the session the confirmation link started. In the database, as Auth's own sign-up
-- endpoint can be called without the site.
--
-- An account created through the admin API with a password and email_confirm set loses the password too: set it with a
-- second call (scripts/feed-e2e.sh does).
create function private.drop_unconfirmed_password()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.encrypted_password := null;
  return new;
end
$$;

revoke all on function private.drop_unconfirmed_password() from public, anon, authenticated;

create trigger drop_unconfirmed_password
  before update on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function private.drop_unconfirmed_password();
