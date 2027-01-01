# Docs and blog

## Docs pipeline

`/docs` is rendered by Fumadocs from Markdown under `content/docs/` (gitignored, generated). `pnpm sync:docs`
(`scripts/sync-docs.mjs`) runs before `dev`/`build`: it reads each docs version's markdown from git and transforms
it (injects frontmatter, rewrites links). The pages stay `.md`, compiled as plain Markdown, so nothing in a release's
docs runs as code when the site builds. The numbered list of guides in each repository's `docs/README.md` orders the
sidebar, under the list's `###` headings, and gives each guide its description, which is its meta description and its line in `llms.txt`; a page that
list leaves out comes after the listed ones, described by its first sentence.

The versions are listed in [`docs-versions.json`](../docs-versions.json), newest first: each minor version (`0.4`,
`1.2`) with the Core and Pro release tags its docs come from (Core's repository, and the public `tenantry-pro-docs`
repository, which each Pro release publishes and tags). The newest is served at `/docs`, each older one at
`/docs/v<version>` with a notice pointing to the latest; the sidebar has a version dropdown and search covers
the version being read. The tags are read from partial clones kept in `content/_src/` (gitignored), so every
build, local ones included, shows what the released packages do. Each minor has its own docs, after 1.0 as before,
because a customer whose rights to new releases end at a minor needs the docs of the release they can restore; the
newest patch of each minor is shown. Each group ends with a Changelog page: the minor's releases from the tag's
`CHANGELOG.md`, with a link to the rest (`scripts/docs-changelog.mjs`); tenantry-pro-docs has Pro's from 0.5.0.
Each sync fetches the listed tags again, so moving a tenantry-pro-docs tag to corrected docs publishes them at the next
deployment. A release build fails when a link in the docs reaches no page or heading the sync wrote, or is
still relative after rewriting (`scripts/docs-links.mjs`).

Releasing Core or Pro needs no edit to the site. The owner pushes a signed `v*` tag, and the repository's release
workflow publishes the packages; Pro's also publishes its docs to tenantry-pro-docs under the same tag. The
`docs-versions` workflow is scheduled hourly, at 23 minutes past, and reads both repositories' tags
(`scripts/docs-versions-update.mjs`). A Core tag counts once NuGet lists its version (Tenantry.Core's registration),
since Core is tagged before its release runs; pre-release tags never count. To take a Core release back, unlist it on
NuGet and the next run drops it; a Pro release is dropped by deleting its tag from tenantry-pro-docs. A minor is listed
once Core has a release in it, with the newest patch of each product. Until Pro has released in it too, its Pro pages
are those of Pro's release before, under a notice that says so, and a link between the two products' docs that has no
target goes to the nearest page. Only the newest minor is shown until
a release has been sold. When checkout opens, `FIRST_SOLD_RELEASE` in `scripts/docs-versions.mjs` is set to Core's and
Pro's newest published releases (their patches can differ, such as `{ core: 'v0.8.1', pro: 'v0.8.0' }`); from then on
every minor from that one is shown, and each product's changelog starts at its own release sold.

The same run reads what the site says about the newest release from the release itself and writes it to
[`newest-release.json`](../newest-release.json): the .NET versions Core's package targets and the number of sample
folders. The home, Pro and comparison pages take these from the file, and the version badge and the docs from `docs-versions.json`. When either file changes, the
workflow commits both to master and staging and runs the test workflow on the commit on each, since its own pushes
start none. That workflow's deploy job deploys the commit once its checks pass ([Deploying](deploying.md)). Staging is
reset to master: commits that only staging has are dropped from it, and the run's warning lists them. When one of them
adds a migration, staging is left alone instead, with a warning ([Deploying](deploying.md#trying-a-migration-on-the-sandbox)). A run that finds
nothing new but sees its own commit at master's head runs the test workflow if it never ran on it, and fast-forwards
staging to it. That run leaves staging alone, with a warning, when staging has commits master lacks. A release is live
at the first run after its packages are published, plus the few minutes the checks and the build take. GitHub drops
many scheduled runs (since October they have come about every five hours, and up to ten apart), so after a release
run the workflow by hand, from the Actions tab or with `gh workflow run docs-versions.yml -R tenantry-org/tenantry.dev`.

A release whose tag has no `docs` folder, or whose `CHANGELOG.md` has no section for it, is left out, and its line keeps
the release before it. So is a release of the newest line that does not give the facts above: a nuspec without target
frameworks, or no sample folder. The run commits what it can publish, then
fails, with the releases left out and why in its summary, and fails again at each run until the release is fixed or
replaced. A run that cannot reach NuGet or read a file from a tag publishes nothing. A release build fails before
deploying, and production keeps the last deployment, if a listed tag cannot be read or its docs are incomplete. Two things
on the site are not release data. The code samples on the home and Pro pages are updated by hand when a minor release
changes the API they show. The instructions for restoring from the package feed (the Install page and the emails) are
written by the site, which serves the feed, with its own address (`src/lib/install-snippets.ts`); Pro's installation
guide uses the same source key and variable (`TenantryPro`, `TENANTRY_FEED_TOKEN`), so the two agree whatever a
release's guide says.

If a release has not reached the site, run `docs-versions` by hand first. If that does not help, check in this order: NuGet lists the Core version
(`https://www.nuget.org/packages/Tenantry.Core`), or tenantry-pro-docs has the Pro tag (Pro's publish-docs job may need
a re-run); the latest `docs-versions` run, whose summary names any release it left out; the test run on its commit on master,
whose deploy job deploys it; then the Vercel deployment. `pnpm docs:update` does the same as the workflow locally, and
`pnpm docs:check` fails unless both files match the releases.

To preview unreleased docs locally, set an override, for example `PRO_DOCS_DIR=../tenantry-pro/docs pnpm dev` (or
`CORE_DOCS_DIR`); it replaces the newest version's docs. Vercel and CI builds refuse overrides.

## Blog

Posts are Markdown files in `content/blog/` (`<slug>.md`, served at `/blog/<slug>`), a fumadocs-mdx collection
whose frontmatter `source.config.ts` checks:

```yaml
---
title: Running EF Core migrations across tenant databases
description: One sentence, for the index, search results and link previews.
date: 2026-10-10 # published; `updated:` too, when it changes in substance
author: Oliver McNally
versions: Tenantry 0.5, .NET 10, EF Core 10 # what its examples were checked against
tags: [dotnet, efcore, multitenancy] # dev.to's: at most four, lowercase letters and digits
next: { label: Read the migration guide, href: /docs/pro/migration-orchestration }
draft: true # until it is ready; then remove the line
---
```

Write plain Markdown, without MDX components: dev.to gets the same text. A generic type outside a code span
(`List<T>`) is read as HTML and disappears, as it would on dev.to. Merging a post to `master` publishes it. A draft
has a page locally and in the sandbox, marked as one, but is never in production, the RSS feed (`/blog/rss.xml`), the
sitemap or on dev.to.

Each published post is copied to dev.to. After each push to master, the `devto` workflow (`scripts/devto-sync.mjs`)
waits until tenantry.dev serves the pushed commit's posts, and only them (`/blog/posts.json`; the test workflow deploys
a commit once its checks pass), then creates each published post's dev.to article, or updates it when the post changed.
It finds the article by its canonical URL, the post's address here, so dev.to links back and search engines credit the
site. A post put back to draft or removed has its article unpublished, and published again with the post; the account's
articles whose canonical URL is not a blog address here are left alone. The site is the source: an edit or an unpublish
made on dev.to is undone the next time the sync finds the article differs. dev.to replaces a new article's tags with its
own, so the post's tags are sent only when its article is created. It needs the `DEVTO_API_KEY` secret (dev.to →
Settings → Extensions) and does nothing without it; the `DEVTO_ORGANIZATION_ID` variable publishes new articles under
that dev.to organisation. Run it from the Actions tab to retry.
