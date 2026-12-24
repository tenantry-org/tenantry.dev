import type { SortedResult } from 'fumadocs-core/search';
import { describe, expect, it } from 'vitest';
import { guidesFirst } from './search-order';

const page = (url: string, content: string, ...texts: string[]): SortedResult[] => [
  { id: url, type: 'page', url, content },
  ...texts.map((text, index) => ({
    id: `${url}-${index}`,
    type: 'text' as const,
    url: `${url}#${index}`,
    content: text,
  })),
];
const API = page('/docs/core/api/tenantry-itenantstore', 'ITenantStore', 'Reads tenants from a store.');
const CACHING = page('/docs/core/caching', 'Caching per tenant', 'The tenant store is cached.');
const STORES = page('/docs/core/tenant-stores', '<mark>Tenant</mark> <mark>stores</mark>', 'Where tenants are.');
const pages = (results: SortedResult[]) => results.filter(({ type }) => type === 'page').map(({ url }) => url);

describe('guidesFirst', () => {
  it('puts the guide named by the query first, then other guides, then the API reference', () => {
    const results = guidesFirst('tenant store', [...API, ...CACHING, ...STORES], 20);

    expect(pages(results)).toEqual([
      '/docs/core/tenant-stores',
      '/docs/core/caching',
      '/docs/core/api/tenantry-itenantstore',
    ]);
    // Each page keeps its own passages under it.
    expect(results).toEqual([...STORES, ...CACHING, ...API]);
  });

  it("keeps the engine's order for the name of an API member", () => {
    expect(pages(guidesFirst('ITenantStore', [...API, ...STORES], 20))[0]).toBe('/docs/core/api/tenantry-itenantstore');
  });

  it('returns no more pages than asked for', () => {
    expect(pages(guidesFirst('tenant', [...API, ...CACHING, ...STORES], 2))).toHaveLength(2);
  });
});
