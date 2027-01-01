# Developing

## The local Supabase stack

The local Supabase stack (`supabase start`) runs from `supabase/config.toml`. Signing in with GitHub needs a GitHub
OAuth app whose callback URL is `http://127.0.0.1:54321/auth/v1/callback`: put its client id and
secret in `.env.local` (`SUPABASE_AUTH_EXTERNAL_GITHUB_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GITHUB_SECRET`), where
the CLI reads them, and restart the stack.

After changing a migration, rebuild the local database from the migrations, as CI does (`supabase db start` if it is
not running, then `supabase db reset`, which discards its data), and run `pnpm db:types`. CI regenerates the types
from the migrations and fails if the committed file differs, so generate them with the Supabase CLI version its
database job pins.

## Two versions of TypeScript

TypeScript is installed twice, under aliases. `@typescript/native` is TypeScript 7 (`npm:typescript@^7`): its
`tsc` is what `pnpm typecheck` runs, in `pnpm test` and CI. `typescript` is TypeScript 6
(`npm:@typescript/typescript6@^6`) for typescript-eslint, which needs TypeScript 6's compiler API: its supported range
ends before 6.1, and TypeScript 7.0 has only a new, unstable API. Next's build runs the `typescript` package's own
compiler (`tsc6`), so the build type-checks with TypeScript 6 and `pnpm typecheck` with 7, and code must pass both.
Dependabot skips aliased packages, so these two are updated by hand. Once typescript-eslint supports TypeScript 7, drop
the aliases: `typescript` becomes TypeScript 7 itself, and `@typescript/native` goes.
