-- The emails that Resend did not accept: a customer's notice, or an alert to the operator. The next run of the jobs
-- (/api/jobs, /api/reconcile) sends them again, and answers 500 while any is left. They were counted in the server
-- instance that failed to send them, which the scheduler's next call seldom reached, or not at all. A row is deleted
-- once its email is accepted, or given up on. It holds an address and an email's text: RLS is on, and there is no
-- policy. There is no down migration.

create table public.unsent_emails (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('alert', 'customer')),
  recipient text not null,
  subject text not null,
  html text not null,
  idempotency_key uuid not null,
  created_at timestamp with time zone not null default now()
);

alter table public.unsent_emails enable row level security;

grant select, insert, update, delete on public.unsent_emails to service_role;
