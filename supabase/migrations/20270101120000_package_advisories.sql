-- Security advisories for Tenantry Pro's packages, which the package feed serves as NuGet's vulnerability data
-- (src/server/feed/advisories.ts), so that `dotnet restore` and `dotnet list package --vulnerable` warn about an
-- affected version. The operator records one once it is public (docs/package-feed.md): a row for each affected package
-- and, where a fix is released for more than one minor, each affected run of versions, from introduced_in up to but not
-- including fixed_in. Both are versions the feed holds, so an advisory cannot be recorded before its fix is published.
--
-- A wrong row is corrected, or withdrawn with withdrawn_at, and never deleted: the feed dates its data by the latest
-- updated_at, and a client or a mirror may keep what it has until that date is later. Only the service role reads or
-- writes the table: RLS is on, and there is no policy. There is no down migration.

create table public.pro_advisories (
  -- The public advisory, which NuGet prints with its warning.
  url text not null check (url ~ '^https://[^[:space:]]+$'),
  lower_id text not null,
  introduced_in text not null,
  fixed_in text not null references public.pro_releases,
  -- As GitHub's advisories name them.
  severity text not null check (severity in ('low', 'moderate', 'high', 'critical')),
  withdrawn_at timestamp with time zone,
  updated_at timestamp with time zone not null default now(),
  primary key (url, lower_id, introduced_in),
  constraint pro_advisories_introduced_in_fkey
    foreign key (lower_id, introduced_in) references public.pro_packages (lower_id, version)
);

create function private.check_advisory()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- A release candidate comes before its release.
  if not (
    select (f.major, f.minor, f.patch, coalesce(f.rc, 2147483647))
      > (i.major, i.minor, i.patch, coalesce(i.rc, 2147483647))
    from public.pro_releases f, public.pro_releases i
    where f.version = new.fixed_in and i.version = new.introduced_in
  ) then
    raise exception 'The fixed version % is not later than %, the first affected', new.fixed_in, new.introduced_in
      using errcode = '23514';
  end if;

  new.updated_at := now();
  return new;
end
$$;

revoke all on function private.check_advisory() from public, anon, authenticated;

create trigger check_advisory
  before insert or update on public.pro_advisories
  for each row execute function private.check_advisory();

alter table public.pro_advisories enable row level security;

grant select, insert, update, delete on public.pro_advisories to service_role;
