-- The operator's alerts that could not be emailed: the next drain of the jobs (/api/jobs, /api/reconcile) sends them
-- again, and answers 500 while any is left. They were counted in the server instance that failed to send them, which
-- the scheduler's next call seldom reached. A row is deleted once its email is accepted. An alert can name a customer by
-- their Paddle ids, and its text is internal: RLS is on, and there is no policy. There is no down migration.

create table public.operator_alerts (
  id bigint generated always as identity primary key,
  subject text not null,
  detail text not null,
  created_at timestamp with time zone not null default now()
);

alter table public.operator_alerts enable row level security;

grant select, insert, update, delete on public.operator_alerts to service_role;
