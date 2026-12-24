# Contributing to tenantry.dev

To report a problem or request a feature, open an issue.

## Local workflow

```bash
pnpm install
pnpm dev          # runs sync:docs, then next dev
pnpm test         # lint + Prettier + tsc + Vitest; must pass before you push
```

See [Configuration](docs/configuration.md) for the environment (copy `.env.example` to `.env.local`),
[Developing](docs/developing.md) for the local Supabase stack, and [Docs and blog](docs/content.md) for the docs
pipeline.

## Pull requests

1. Create a topic branch.
2. Make your change with tests where applicable.
3. Check that `pnpm test` passes locally.
4. Open a PR; CODEOWNERS are auto-requested for review.

## Security

Please **do not** report security vulnerabilities through public issues. See [SECURITY.md](SECURITY.md).
