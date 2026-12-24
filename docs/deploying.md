# Deploying

A push to master deploys production (tenantry.dev, the Supabase project `tenantry`); a push to staging deploys the
sandbox (sandbox.tenantry.dev, the project `tenantry-sandbox`). Vercel's Git integration does not deploy either branch
(`vercel.json`, `git.deploymentEnabled`); the `deploy` job of `.github/workflows/test.yml` does, once every other job
has passed, in the order that keeps the code and the schema together: it builds the deployment with the Vercel CLI
without making it live, applies the branch's pending migrations to the branch's project (`supabase db push`, in order,
refusing one older than the newest applied) and checks that the migrated project still keeps customers apart
(`scripts/test-live-boundaries.sh`: the one database test that is safe on a project in use), then makes the deployment
live (`vercel promote` for production, the `sandbox.tenantry.dev` alias for the sandbox). The previous
deployment runs on the new schema only for the moment of the switch, and the new one never runs on the old schema. A
failed migration or test leaves the built deployment unpromoted and the previous one live; fix and push again. Runs on
one branch queue rather than cancel each other, so two pushes migrate in order. A high advisory in a package the site
runs stops a deployment; one in a development tool fails only the audit workflow. Other branches still get Vercel's
preview deployments, without a migration.

The job needs three secrets, and fails before building when one is missing: `VERCEL_TOKEN` (Vercel → Account → Tokens,
scoped to the team), `SUPABASE_ACCESS_TOKEN` (Supabase → Account → Access Tokens), and the project's database password
(the project → Settings → Database): `SUPABASE_DB_PASSWORD_PRODUCTION` or `SUPABASE_DB_PASSWORD_SANDBOX`. Keep them in
the repository's environments `production`, limited to master, and `sandbox`, limited to staging (Settings →
Environments), so a workflow on another branch cannot read them; repository secrets work too, but every branch's
workflows can. The job runs the Vercel CLI that `tools/vercel/package-lock.json` pins; Dependabot updates it. The migrations have no down migrations: before merging one that drops or rewrites data into master, take a
dump (`supabase db dump --linked`) and check the project's backups.
