import 'server-only';
import type { Advisory, AdvisorySeverity, FeedPackage } from '@/server/db/package-feed';
import { compareVersions, parseVersion, type ReleaseVersion } from './version';

/**
 * The feed's vulnerability data: the security advisories recorded for Tenantry Pro's packages (pro_advisories), in the
 * two forms NuGet reads. Restore's audit, and `dotnet list package --vulnerable` with audit sources configured, read
 * the VulnerabilityInfo resource (https://learn.microsoft.com/en-us/nuget/api/vulnerability-info); without audit
 * sources the latter, like Visual Studio's package manager, reads the package's registration.
 */

const SEVERITY: Record<AdvisorySeverity, 0 | 1 | 2 | 3> = { low: 0, moderate: 1, high: 2, critical: 3 };

// What the index says while no advisory is recorded: a date earlier than any advisory's.
const NEVER_UPDATED = Date.parse('2027-01-01T00:00:00Z');

/**
 * The vulnerability index: one page with every advisory. A client may keep its copy of the page until `@updated` is
 * later than it, so a withdrawn advisory counts here, though the page leaves it out. (NuGet's own keeps both for 30
 * minutes.)
 */
export function vulnerabilityIndex(base: string, advisories: Advisory[]) {
  const updated = Math.max(NEVER_UPDATED, ...advisories.map((advisory) => advisory.updatedAt.getTime()));
  return [
    {
      '@name': 'advisories',
      '@id': `${base}/vulnerabilities/advisories.json`,
      '@updated': new Date(updated).toISOString(),
      comment: 'Security advisories for Tenantry Pro',
    },
  ];
}

/**
 * The vulnerability page: each affected package's advisories, in the order NuGet asks for. With none it is an empty
 * object. NuGet's documentation asks for an empty array there, but its client cannot read one, and warns NU1900.
 */
export function vulnerabilityPage(advisories: Advisory[]) {
  const current = advisories.filter((advisory) => !advisory.withdrawn).sort(latestFirst);
  const page: Record<string, { severity: number; url: string; versions: string }[]> = {};
  for (const { lowerId, severity, url, introducedIn, fixedIn } of current) {
    (page[lowerId] ??= []).push({ severity: SEVERITY[severity], url, versions: `[${introducedIn}, ${fixedIn})` });
  }
  return page;
}

/** The advisories a package version is affected by, as its registration gives them. */
export function vulnerabilitiesOf(pkg: FeedPackage, advisories: Advisory[]) {
  return advisories
    .filter(
      (advisory) =>
        !advisory.withdrawn &&
        advisory.lowerId === pkg.lowerId &&
        compareVersions(pkg, parsed(advisory.introducedIn)) >= 0 &&
        compareVersions(pkg, parsed(advisory.fixedIn)) < 0,
    )
    .sort(latestFirst)
    .map(({ url, severity }) => ({ advisoryUrl: url, severity: String(SEVERITY[severity]) }));
}

// By the end of the affected range, then its start, latest first, then by address.
function latestFirst(a: Advisory, b: Advisory): number {
  return (
    compareVersions(parsed(b.fixedIn), parsed(a.fixedIn)) ||
    compareVersions(parsed(b.introducedIn), parsed(a.introducedIn)) ||
    (a.url < b.url ? -1 : Number(a.url > b.url))
  );
}

// Both versions are of recorded releases (foreign keys), which the feed accepts only in the form parseVersion reads.
function parsed(version: string): ReleaseVersion {
  const parts = parseVersion(version);
  if (!parts) throw new Error(`Advisory version ${version} is not a version the feed accepts`);
  return parts;
}
