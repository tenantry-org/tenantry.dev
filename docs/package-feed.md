# The package feed

Tenantry Pro's private NuGet v3 feed, `/feed/v3/index.json` (`src/server/feed`).

## Publishing

Tenantry Pro's release workflow and `scripts/feed-publish.sh` publish packages with the endpoint below. This is the
contract both rely on; change it here and in both clients together.

`PUT /feed/v3/package`, which is what `dotnet nuget push --source <site>/feed/v3/index.json --api-key <key>` sends: the
`.nupkg` as a multipart form file. It takes one of two credentials:

- The release workflow sends a GitHub Actions OIDC token as `Authorization: Bearer <token>`, requested with the audience
  `<site>/feed` (`https://tenantry.dev/feed` in production). The site checks it against GitHub's signing keys and
  accepts it only from `.github/workflows/release.yml` in `tenantry-org/tenantry-pro`, running for a `v*` tag pushed by
  a login in `FEED_PUBLISH_ACTORS` (comma-separated). Without that setting, no token is accepted. No key is stored
  anywhere for it (`src/server/feed/github-oidc.ts`). The repository is also matched by its numeric id and its org's,
  which GitHub never reuses, so a repository that takes the name after a rename or deletion cannot publish; if Pro's
  repository is ever recreated or moved to another org, update the two ids in `github-oidc.ts`.
- The operator's script, for the sandbox, sends a publish key in the `X-NuGet-ApiKey` header. The deployment holds only
  the key's SHA-256 (`FEED_PUBLISH_KEY_SHA256`); without it every push with a key is refused. Production can leave it
  unset once releases publish with OIDC tokens.

| Answer | Meaning                                                                               | What a client does  |
| ------ | ------------------------------------------------------------------------------------- | ------------------- |
| 201    | Published. The package's release is recorded with its first package.                  | Carry on.           |
| 409    | This id and version is already published with exactly these bytes (the same SHA-512). | Treat as published. |
| 400    | Refused, with the reason as text (below).                                             | Fail.               |
| 403    | No credential, the wrong key, or an OIDC token refused, with the reason as text.      | Fail.               |
| 413    | Larger than 4 MB (a Vercel function takes a body of at most 4.5 MB).                  | Fail.               |

`dotnet nuget push --skip-duplicate` and the script treat 409 as published, so re-running a release is safe. Every other
refusal is 400, never 409, so that `--skip-duplicate` cannot hide it: an id that is not `Tenantry.Pro` or
`Tenantry.Pro.*`, or differs only in case from a published one, including one published at the same moment; a version
that is neither `major.minor.patch` nor a release candidate `major.minor.patch-rc.N` (N from 1, no leading zeros, lower
case, no build metadata), as Pro's release process tags them; different bytes under a version already published (a
published version never changes: publish a new one); a `tenantry-release.json` date outside the rules below, or a
security flag that disagrees with its release or is set on an `X.Y.0` release or a release candidate; a patch release
whose `X.Y.0` release is not published; a package that cannot be read, or whose `tenantry-release.json` is not a JSON
object.

A release candidate is published and served like any release, and dated when it is published; it never takes its
minor's date. The feed lists versions in
SemVer's order, each candidate before its release, so NuGet restores a candidate only when the version or range asked
for allows prereleases (`0.8.0-rc.1`, `0.8.0-*`), never for a range such as `0.*`. Search leaves candidates out unless
asked for `prerelease=true` and `semVerLevel=2.0.0`.

A package may carry `tenantry-release.json` at its root: `{ "releasedAt": "<ISO 8601>", "security": <bool> }`, which
Pro's release workflow writes from the signed tag (its date, and `Security:` in its message). `releasedAt` may be at most
3 days before the push and 5 minutes after it, and not before an earlier version's date (a candidate is earlier than its
release); without it the release is dated when its first package is published. Every patch release, a security fix or
not, is dated as its `X.Y.0` release for vesting, so customers whose vested releases include `X.Y.0` can restore all of
its patches; the security flag is recorded and listed, and changes no date. For the same reason only its own minor's
earlier releases bound a patch release's `releasedAt`, so a fix released for two minors at once publishes in either
order. The first package of a release fixes its date and flag; later packages of the same release are checked only for
the flag.

`GET /feed/v3/package` with the publish key in `X-NuGet-ApiKey` lists what the feed holds: each release's version, dates
and security flag, with its packages' ids, sizes and SHA-512s. Feed tokens and OIDC tokens cannot read it.

The publish key is a random string, generated once per environment; only its hash goes into the deployment:

```bash
key="$(openssl rand -base64 48 | tr -d '\n/+=')"   # store it in the password manager; only scripts/feed-publish.sh uses it
printf '%s' "$key" | shasum -a 256 | cut -d' ' -f1  # FEED_PUBLISH_KEY_SHA256 for that environment
```

`FEED_PUBLISH_KEY="$key" scripts/feed-publish.sh push https://sandbox.tenantry.dev ./artifacts` pushes a folder of
packages oldest version first, each release candidate before its release, and `scripts/feed-publish.sh list https://sandbox.tenantry.dev` prints the listing.

## Security advisories

The feed serves NuGet's vulnerability data (`VulnerabilityInfo/6.7.0`, and `vulnerabilities` in the registration) from
`pro_advisories` (`src/server/feed/advisories.ts`), so `dotnet restore` warns (NU1901 to NU1904) about an affected
Tenantry Pro package, and `dotnet list package --vulnerable` lists it. It needs no token, as the advisories are public.

A package's security flag records nothing here: it says neither how severe the problem is nor which versions have it.
Once the patches are on the feed and the advisory is public, record it in the Supabase project's SQL editor, in the
sandbox first: a row for each affected package and, where two minors are fixed, each of their ranges. `introduced_in` is
the first affected version on the feed, and `fixed_in` the first fixed one. `severity` is `low`, `moderate`, `high` or
`critical`, as on GitHub. A package that only depends on an affected one needs no row: NuGet audits dependencies too.

```sql
insert into public.pro_advisories (url, severity, lower_id, introduced_in, fixed_in) values
  ('https://github.com/tenantry-org/tenantry-pro-docs/security/advisories/GHSA-…', 'high', 'tenantry.pro.efcore', '0.8.0', '0.8.4'),
  ('https://github.com/tenantry-org/tenantry-pro-docs/security/advisories/GHSA-…', 'high', 'tenantry.pro.efcore', '0.9.0', '0.9.2');
```

Then check `https://tenantry.dev/feed/v3/vulnerabilities/advisories.json`. NuGet keeps its copy for up to 30 minutes.
Correct a wrong row with an update, or withdraw it, and never delete it: the feed dates the data by its latest change, and
a mirror may keep what it has until that date is later.

```sql
update public.pro_advisories set withdrawn_at = now() where url = 'https://github.com/…/GHSA-…';
```

## Tokens, access and testing

A customer creates and revokes feed tokens on the Access page (`src/app/dashboard/pro/actions.ts`); a token is shown
once, only its SHA-256 is stored, and a customer holds at most 10. The feed, the Access page and the Billing page take
what a customer may use from the same rules (`entitlement-policy.ts`: `currentAccess`, `canRestore`, `mayUseRelease`),
so a grace period that has ended stops the feed serving every release at the moment the pages stop saying it does.
Every feed request is counted against the client's IP address before any token is looked up: the route calls
`@vercel/firewall`'s `checkRateLimit` with the rate limit ID `package-feed` (`src/server/feed/rate-limit.ts`) and
answers 429 over the limit. The limit itself is a Vercel Firewall rule with that ID, set in the dashboard. Without the rule, in
`next dev`, or when the firewall cannot be reached, the request goes ahead and a warning is logged. A credential that is
not shaped like a feed token is refused without a database query.

Each package download (a redirect to the package file) is recorded in `feed_downloads`, once the redirect has been
sent: the token, the package and version, the time, and the client's network (an IPv4 address's /24, an IPv6 address's
/48). Only the service role reads it. The daily reconcile run deletes records older than 90 days, the period the
privacy policy states. A HEAD request for a package (a mirror's or a monitor's check) answers 200 without the redirect
and is not recorded.

`scripts/feed-e2e.sh` (`pnpm test:feed-e2e`, and a job in CI) runs the whole journey against a local stack:
publishing, creating tokens through the Access page's actions, restoring as a subscriber, a lapsed customer with vested
releases and one without, revoking a token, a security advisory's warning, and vesting through `scripts/rehearse.mjs` and reconcile.
`scripts/rehearse.mjs` produces, in the sandbox only, the states that take a year to reach (vested, an annual term, a
refund, a chargeback, an operator grant) and undoes them.
