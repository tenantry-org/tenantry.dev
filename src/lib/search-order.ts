import type { SortedResult } from 'fumadocs-core/search';

/**
 * Search results by page: pages whose title has every word of the query, then the other guides, then the API reference,
 * each group in the engine's order, at most `pages` of them. A query that names an API member (`UseTenantry`,
 * `ITenantStore`) keeps the engine's order, which puts its reference page first.
 */
export function guidesFirst(query: string, results: SortedResult[], pages: number): SortedResult[] {
  const groups: SortedResult[][] = [];
  for (const result of results) {
    if (result.type === 'page' || groups.length === 0) groups.push([]);
    groups[groups.length - 1].push(result);
  }
  const member = /^[A-Z]\w*[a-z][A-Z]\w*(<.*>)?$/.test(query.trim());
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const rank = ([page]: SortedResult[]) => {
    if (/\/api(\/|$)/.test(page.url)) return 2;
    const title = String(page.content)
      .replace(/<[^>]+>/g, '')
      .toLowerCase();
    return words.every((word) => title.includes(word)) ? 0 : 1;
  };
  const ordered = member ? groups : groups.toSorted((a, b) => rank(a) - rank(b));
  return ordered.slice(0, pages).flat();
}
