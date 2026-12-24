// Titles for search results, by a docs page's path within its version: a guide whose own title leaves out the technology
// people search for with it. The page's heading and the sidebar keep the guide's title.
const SEARCH_TITLES: Record<string, string> = {
  'core/efcore-integration': 'Multi-tenant EF Core: isolating queries and saves by tenant',
  'core/tenant-resolution': 'Tenant resolution in ASP.NET Core',
  'core/authentication-per-tenant': 'Authentication per tenant in ASP.NET Core',
  'core/aspnetcore-identity': 'Multi-tenant ASP.NET Core Identity',
  'core/caching': 'Caching per tenant with HybridCache and output caching',
  'core/testing': 'Testing tenant isolation in EF Core',
  'pro/database-per-tenant': 'Database per tenant in EF Core',
  'pro/schema-per-tenant': 'Schema per tenant in EF Core',
  'pro/migration-orchestration': 'Migrating every tenant database with EF Core',
  'pro/hangfire': 'Multi-tenant Hangfire jobs',
  'pro/quartz': 'Multi-tenant Quartz.NET jobs',
  'pro/masstransit': 'Multi-tenant MassTransit messages',
  'pro/rebus': 'Multi-tenant Rebus messages',
  'pro/audit-logging': 'Audit logging per tenant in EF Core',
};

/** The title a docs page has in search results, when it is not the page's own. */
export function searchTitle(slugs: string[]): string | null {
  return SEARCH_TITLES[slugs.join('/')] ?? null;
}

/** What a docs page's title ends with: the product it documents, as both have pages such as "Getting started". */
export function titleSuffix(slugs: string[]): string {
  if (slugs[0] === 'core') return 'Tenantry Core';
  if (slugs[0] === 'pro') return 'Tenantry Pro';
  return 'Tenantry docs';
}

/** The pages with a title for search results. */
export const pagesWithSearchTitle = Object.keys(SEARCH_TITLES);
