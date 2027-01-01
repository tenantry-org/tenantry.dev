# tenantry.dev

The website, docs and customer portal of [Tenantry](https://tenantry.dev), multi-tenancy for ASP.NET Core and EF Core.
It sells Tenantry Pro, works out what each customer has paid for, and serves the packages they may use from its own
NuGet feed.

[Live site](https://tenantry.dev) · [Docs](https://tenantry.dev/docs) ·
[Tenantry Core](https://github.com/tenantry-org/tenantry-core)

![The home page of tenantry.dev](.github/images/home.png)

Built with [Next.js](https://nextjs.org/) 16 (App Router), React 19, TypeScript, Tailwind v4,
[Fumadocs](https://fumadocs.dev), Supabase (Postgres), Paddle and Vercel.

## What it does

- The landing page, and pricing for Tenantry Pro through Paddle.
- The docs at `/docs`, searchable, through [Fumadocs](https://fumadocs.dev), taken from the `tenantry-core` and
  `tenantry-pro` repositories (see [Docs and blog](docs/content.md)).
- The commercial backend: Paddle's notifications record each customer's subscriptions and payments, from which the
  site works out what they may use, issues their licence key, and serves Tenantry Pro's packages from its own NuGet
  feed, the package feed.
- The customer portal at `/dashboard/pro`: Access (the releases they may use, feed tokens and the licence key),
  Install (restoring from the package feed) and Billing (the subscriptions, with invoices and the payment method in
  Paddle's portal).

## Architecture

```
Paddle (merchant of record) ──webhook──▶ /api/webhook ──▶ subscriptions + payments ─▶ access, entitlement, licence
                                                              (Supabase, service role)
customer ─▶ /dashboard/pro ─▶ feed tokens ─▶ dotnet restore ─▶ /feed/v3 ─▶ the releases their entitlement allows
release workflow ─▶ PUT /feed/v3/package (publish key) ─▶ pro_releases, pro_packages + the storage bucket
daily cron ─▶ /api/reconcile ─▶ recompute access and entitlement, retry what failed
every few minutes ─▶ /api/jobs ─▶ retry what failed
```

The package feed (`/feed/v3/index.json`, `src/server/feed`) serves an active or in-grace subscriber every release and a
lapsed customer the vested releases. A lapsed customer with nothing vested gets 403 with the reason in an
`X-NuGet-Warning` header, which NuGet prints as a warning (it never prints a failed request's body). Customers
authenticate with feed tokens they create on the Access page; the licence key is never a feed credential. GitHub is
only a way to sign in.

The server's code is in `src/server`, in layers whose imports ESLint keeps pointing one way, and the database's schema,
row-level security and tests in `supabase`. [Architecture](docs/architecture.md) describes each layer.

## Run it locally

```bash
pnpm install
cp .env.example .env.local   # then fill in the services you need
pnpm dev                     # runs sync:docs, then next dev
pnpm test                    # lint, Prettier, tsc and Vitest
```

CI (`.github/workflows/test.yml`) runs `pnpm test`, actionlint on the workflows, ShellCheck on `scripts/*.sh`,
`pnpm build`, the database tests and the package feed's end-to-end test on every push to master or staging and every
pull request. On master and staging its last job then [deploys](docs/deploying.md).

## More

- [Architecture](docs/architecture.md): the server's layers, the database and its tests.
- [Developing](docs/developing.md): the local Supabase stack, and why TypeScript is installed twice.
- [Configuration](docs/configuration.md): environment variables, scheduled routes and the Content-Security-Policy.
- [Customer data](docs/customer-data.md): answering a request for a copy of someone's data, or to erase it.
- [Deploying](docs/deploying.md): what a push to master or staging does, and the secrets it needs.
- [The package feed](docs/package-feed.md): the publishing contract, tokens, access and testing.
- [Docs and blog](docs/content.md): how a release's docs reach the site, and how posts are written.
- [Contributing](CONTRIBUTING.md) and the [security policy](SECURITY.md).

## Licence

The code is under the [Apache License 2.0](LICENSE). The Tenantry name and logo, the blog posts (`content/blog`) and the
legal pages (`src/app/legal`) are not part of that licence and may not be reused. Code examples in the blog posts are
under [MIT-0](https://opensource.org/license/mit-0). Portions derive from Paddle's starter
kit ([NOTICE](NOTICE)).
