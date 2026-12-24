import type { SortedResult } from 'fumadocs-core/search';
import { createSearchAPI } from 'fumadocs-core/search/server';
import { docsVersions } from '@/lib/docs-versions';
import { searchIndex } from '@/lib/search-index';
import { guidesFirst } from '@/lib/search-order';
import { source } from '@/lib/source';

// The site's pages that a docs reader searches for, found in every docs version.
const SITE_PAGES = [
  {
    url: '/pro#pricing',
    title: 'Pricing',
    text: 'Tenantry Pro price: subscription cost, monthly or yearly. Core is free.',
  },
  { url: '/pro', title: 'Tenantry Pro', text: 'What Pro includes: buy a subscription, plans.' },
  { url: '/compare', title: 'Compare with Finbuckle.MultiTenant and ABP', text: 'Tenantry as an alternative.' },
];

// The search index (Orama), built from the docs source (src/lib/search-index.ts).
const search = createSearchAPI('advanced', {
  indexes: () => [
    ...source.getPages().map(searchIndex),
    ...SITE_PAGES.map(({ url, title, text }) => ({
      id: `${url}#`,
      url,
      title,
      description: text,
      structuredData: { headings: [], contents: [{ heading: undefined, content: text }] },
      tag: docsVersions.map(({ version }) => version),
    })),
  ],
});

/** Answers the search dialog: `query`, within the docs version in `tag`, guides before the API reference. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get('query') ?? '';
  // Enough results that a guide behind many API pages is among them before they are ordered.
  const results: SortedResult[] = query
    ? await search.search(query, { tag: params.get('tag') ?? undefined, limit: 500 })
    : [];
  return Response.json(guidesFirst(query, results, 20));
}
