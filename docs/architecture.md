# Architecture

Key code is in `src/server`, in layers whose imports point only down this list (ESLint enforces it):

- `feed/`: Tenantry Pro's NuGet v3 feed (`/feed/v3/index.json`, routed by `src/app/feed/v3`), with each customer's
  feed tokens, the read resources filtered to the releases they may use, and publishing for the release workflow.
  `scripts/feed-e2e.sh` runs a real `dotnet restore` against it.
- `billing/`: the rules and services. They cover what a customer may access now and owns for good, computed from
  their subscriptions and payments (`entitlement-policy.ts`, with the Paddle behaviour it assumes in
  `paddle-assumptions.ts`); storing that and keeping their licence and emails in line with it (`customer-access.ts`);
  applying Paddle's notifications (`apply-paddle-event.ts`); the reconcile run; and the Pro pages' read models, one
  per page, each reading only what its page shows (`pro-pages.ts`).
- `jobs/`: the worker that runs each customer's jobs (Paddle events and reconciles) one at a time and in order. A
  Paddle event is stored without its payment attempts' card or PayPal details, and the daily reconcile run deletes
  jobs done more than 30 days ago, the period the privacy policy states.
- `integrations/`: Paddle, email (Resend) and the licence issuer.
- `db/`: `createUserClient` (the signed-in user's session; RLS applies) and `createServiceRoleClient` (bypasses
  RLS), and the only modules that query the database: the billing tables' store, the customer jobs and the
  dashboard's reads. The clients are typed by `src/lib/supabase/database.types.ts`, which is generated from the
  migrations.
- `config/`: `serverConfig()`, the server's configuration, with every setting validated when the server starts.

Modules in `src/server` import `server-only` (except `db/update-session.ts`, which the proxy runs), so a client
component that pulls one in fails the build. The services that change a customer's access (`customer-access.ts`,
`reconcile-customer.ts`, `apply-paddle-event.ts`) take what they use from the layers below as
their last argument (`billing/deps.ts`), defaulting to the real modules, so their tests pass an in-memory billing store
and fakes instead of replacing modules; the read models are tested against a fake Supabase client. `src/lib` holds
helpers for both sides, and `src/test` the fakes the tests share.

The database schema, with its RLS policies and functions, starts with
`supabase/migrations/20261002120000_baseline.sql`; later changes are migrations after it. Their tests are in
`supabase/tests/database/` (`supabase test db`, which needs an empty database), those that need the local stack in `supabase/local-tests/` (`supabase test db supabase/local-tests`), and a migration that
moves data is tested against rows of the schema before it in `supabase/migration-tests/`, in a folder named after the
migration (`pnpm test:migrations` runs every folder).
