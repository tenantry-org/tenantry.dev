import type { ReactNode } from 'react';
import Link from 'next/link';
import { publishedSince } from '@/lib/docs-versions';

// Finbuckle.MultiTenant checked on 24 December 2026 at 11.0.3, and at 10.1.4 where v10 is named; ABP on 1 January 2027 at
// 11.0.2 (the documents in SOURCES, their source and their packages); and Tenantry Core and Pro 0.8. Check them again
// when any of them releases a major version. A row whose Finbuckle or ABP cell the sources do not support is left out,
// not filled in.
const FINBUCKLE = 'https://github.com/Finbuckle/Finbuckle.MultiTenant/blob/v11.0.3';

const PROJECTS = ['Your own query filters', 'Finbuckle.MultiTenant', 'ABP', 'Tenantry'] as const;

// The rules analyzers.md lists as warnings by default, worded as in features.tsx: Core 0.8.0 adds TNY1004 and widens
// TNY1002 to any query that reads a tenant-owned entity. Kept behind the gate: a withdrawn release leaves the site
// (docs/content.md).
function buildWarnings(): string {
  return publishedSince('core', 'v0.8.0')
    ? 'Build warnings for a DbContext registered without UseTenantry(), an entity with a TenantId that is not tenant-owned, a query that ignores the tenant filter, and a tenant read from the request with no access validator'
    : 'Build warnings for an entity with a TenantId that is not tenant-owned, IgnoreQueryFilters() on a tenant-owned entity, and a tenant read from the request with no access validator';
}

const ROWS: { label: string; cells: [ReactNode, ReactNode, ReactNode, ReactNode]; fullOnly?: boolean }[] = [
  {
    label: 'What your DbContext needs',
    cells: [
      'A filter on each entity, and a SaveChanges override',
      'Derive from MultiTenantDbContext, or implement IMultiTenantDbContext, configure entities in OnModelCreating and call EnforceMultiTenant() in SaveChanges',
      'Derive from AbpDbContext and register it with AddAbpDbContext, in an ABP application',
      'One call, options.UseTenantry()',
    ],
  },
  {
    label: 'Saving an entity with another tenant’s TenantId',
    cells: [
      'Whatever your SaveChanges override checks',
      'Throws by default; TenantMismatchMode can ignore or overwrite it instead. Updates and deletes match the primary key alone, unless TenantId is part of it, so one of an entity that was not queried, with another tenant’s row’s id, changes that row',
      'Saved with that TenantId. ABP sets TenantId from the current tenant when the entity object is created, and does not check it on save; its docs say changing it moves the entity to that tenant, and advise setting it only in the entity’s constructor',
      'Throws before anything is written. Every update and delete also matches the tenant stored in the row, so one aimed at another tenant’s row by its id changes nothing and throws',
    ],
  },
  {
    label: 'Queries and saves with no current tenant',
    cells: [
      'Whatever your filter does with a null tenant',
      'From v11, queries return nothing and saves throw; in v10, queries throw',
      'Runs as the host: queries return the host’s rows, whose TenantId is null, and saves are not refused',
      'Queries return nothing, and saves throw by default',
    ],
    fullOnly: true,
  },
  {
    label: 'Tenant key type',
    cells: [
      'Yours',
      'Any IEquatable type from v11; string in v10',
      'Guid',
      'Any IEquatable and IParsable type: Guid, int, string and others',
    ],
    fullOnly: true,
  },
  {
    label: 'DbContext pooling with a database per tenant',
    cells: [
      'You write it',
      'No: v11 documents a pooled context for a shared database, and says not to use it when connection strings vary per tenant; v10 documents none',
      'Not documented',
      // The option replaced the argument in Core 0.8.0.
      `Yes: AddDbContextPerTenantDatabase with ${publishedSince('core', 'v0.8.0') ? 'contexts.Pooled = true' : 'pooled: true'}, which checks before each connection and command that the tenant has not changed`,
    ],
    fullOnly: true,
  },
  {
    label: 'Checks at build time',
    cells: [
      'None, unless you write analyzers',
      'None: its packages have no analyzers',
      'None: its EF Core package has no analyzers',
      buildWarnings(),
    ],
    fullOnly: true,
  },
  {
    label: 'Create and migrate tenant databases',
    cells: [
      'You write it',
      'No',
      'The layered application template’s DbMigrator migrates each tenant’s own database in turn, and stops at the first that fails; a handler you write can migrate one when its tenant is created. The commercial SaaS module adds managing tenants’ connection strings from a UI',
      'Yes, in Pro: one that fails does not stop the others, several migrate at once, and the run reports each and sets the exit code',
    ],
  },
  {
    label: 'Per-tenant options and authentication',
    cells: ['You write it', 'Yes, both', 'Per-tenant settings and features', 'Yes, both'],
  },
  {
    label: 'Tenant stores',
    cells: [
      'Yours',
      'In-memory, configuration, EF Core, HTTP remote and echo; a distributed cache, which from v11 sits in front of a store',
      'Configuration, and a database store with a management UI in the Tenant Management module',
      'An ITenantStore of three methods over whatever holds your tenants, cached by Core; an in-memory store for tests and demos',
    ],
    fullOnly: true,
  },
  {
    label: 'Licence',
    cells: [
      'Yours',
      <>
        {/* The terms moved three times in the four months to December 2026, so the amounts are left to its pages. */}
        Source Apache-2.0. From v11, the official packages are under an{' '}
        <a
          href={`${FINBUCKLE}/OSMFEULA.txt`}
          target={'_blank'}
          rel={'noopener noreferrer'}
          className={'text-link hover:underline'}
        >
          Open Source Maintenance Fee agreement
        </a>
        : an organisation with annual gross revenue of US$1M or more that uses them in revenue-generating work pays a
        monthly{' '}
        <a
          href={'https://github.com/sponsors/Finbuckle'}
          target={'_blank'}
          rel={'noopener noreferrer'}
          className={'text-link hover:underline'}
        >
          fee
        </a>
        . v10 does not require it
      </>,
      'LGPL-3.0; the SaaS module needs a commercial ABP licence (Team or higher)',
      <>
        Core Apache-2.0, free for commercial use; Pro a{' '}
        <Link href={'/pro#pricing'} className={'text-link hover:underline'}>
          subscription
        </Link>
      </>,
    ],
  },
];

// The documents the Finbuckle.MultiTenant and ABP cells, and the notes on /compare, are taken from.
const SOURCES: { project: string; links: { label: string; href: string }[] }[] = [
  {
    project: 'Finbuckle.MultiTenant',
    links: [
      { label: 'EF Core', href: `${FINBUCKLE}/docs/EFCore.md` },
      { label: 'Stores', href: `${FINBUCKLE}/docs/Stores.md` },
      {
        label: 'Strategies',
        href: `${FINBUCKLE}/docs/Strategies.md`,
      },
      { label: 'Options', href: `${FINBUCKLE}/docs/Options.md` },
      {
        label: 'Authentication',
        href: `${FINBUCKLE}/docs/Authentication.md`,
      },
      {
        label: 'TenantInfo',
        href: `${FINBUCKLE}/src/Finbuckle.MultiTenant.Abstractions/TenantInfo.cs`,
      },
      { label: 'README', href: `${FINBUCKLE}/README.md` },
      { label: 'Sponsors page', href: 'https://github.com/sponsors/Finbuckle' },
      { label: 'Maintenance fee agreement', href: `${FINBUCKLE}/OSMFEULA.txt` },
      { label: 'NuGet', href: 'https://www.nuget.org/packages/Finbuckle.MultiTenant.EntityFrameworkCore' },
    ],
  },
  {
    project: 'ABP',
    links: [
      { label: 'Multi-tenancy', href: 'https://abp.io/docs/latest/framework/architecture/multi-tenancy' },
      { label: 'EF Core', href: 'https://abp.io/docs/latest/framework/data/entity-framework-core' },
      {
        label: 'DbMigrator',
        href: 'https://github.com/abpframework/abp/blob/11.0.2/templates/app/aspnet-core/src/MyCompanyName.MyProjectName.Domain/Data/MyProjectNameDbMigrationService.cs',
      },
      { label: 'SaaS module', href: 'https://abp.io/docs/latest/modules/saas' },
      { label: 'Tenant Management module', href: 'https://abp.io/docs/latest/modules/tenant-management' },
      { label: 'Settings', href: 'https://abp.io/docs/latest/framework/infrastructure/settings' },
      { label: 'Features', href: 'https://abp.io/docs/latest/framework/infrastructure/features' },
      { label: 'NuGet', href: 'https://www.nuget.org/packages/Volo.Abp.EntityFrameworkCore' },
    ],
  },
];

/**
 * Tenantry beside its alternatives, in the facts each project documents, with links to those documents. The home page
 * shows the main rows; /compare passes `full` for every row.
 */
export function ComparisonTable({ full = false }: Readonly<{ full?: boolean }>) {
  const rows = full ? ROWS : ROWS.filter((row) => !row.fullOnly);

  return (
    <div>
      <div className={'overflow-x-auto rounded-xl border border-border bg-card'}>
        <table className={'w-full min-w-[720px] text-left text-sm'}>
          <thead>
            <tr className={'border-b border-border'}>
              <th className={'sticky left-0 bg-card p-4'} />
              {PROJECTS.map((project) => (
                <th
                  key={project}
                  scope={'col'}
                  className={project === 'Tenantry' ? 'p-4 font-semibold text-link' : 'p-4 font-semibold'}
                >
                  {project}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className={'border-b border-border last:border-0 align-top'}>
                <th scope={'row'} className={'sticky left-0 max-w-32 bg-card p-4 font-medium md:max-w-none'}>
                  {row.label}
                </th>
                {row.cells.map((cell, index) => (
                  <td key={PROJECTS[index]} className={'p-4 text-muted-foreground'}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={'mt-4 flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground'}>
        {SOURCES.map((source) => (
          <p key={source.project}>
            Sources for {source.project}:{' '}
            {source.links.map((link, index) => (
              <span key={link.href}>
                {index > 0 && ', '}
                <a
                  href={link.href}
                  target={'_blank'}
                  rel={'noopener noreferrer'}
                  className={'text-link hover:underline'}
                >
                  {link.label}
                </a>
              </span>
            ))}
            .
          </p>
        ))}
      </div>
    </div>
  );
}
