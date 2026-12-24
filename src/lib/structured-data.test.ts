import { describe, expect, it, vi } from 'vitest';
import { blogPosting, docsBreadcrumbs } from './structured-data';

vi.mock('@/lib/blog', () => ({ absoluteUrl: (path: string) => `https://tenantry.dev${path === '/' ? '' : path}` }));

const trail = (slugs: string[], title: string) =>
  docsBreadcrumbs({ slugs, title, url: ['/docs', ...slugs].join('/') }).itemListElement.map(({ name, item }) => [
    name,
    item.replace('https://tenantry.dev', ''),
  ]);

describe('structured data', () => {
  it('describes a post, last changed when it was published unless it was updated', () => {
    const post = {
      title: 'A title',
      description: 'What it says.',
      date: '2026-10-01',
      author: 'A Person',
      url: '/blog/a-title',
    };

    expect(blogPosting(post)).toMatchObject({
      '@type': 'BlogPosting',
      headline: 'A title',
      datePublished: '2026-10-01',
      dateModified: '2026-10-01',
      author: { '@type': 'Person', name: 'A Person' },
      mainEntityOfPage: 'https://tenantry.dev/blog/a-title',
    });
    expect(blogPosting({ ...post, updated: '2026-11-01' }).dateModified).toBe('2026-11-01');
  });

  it("gives a docs page's place", () => {
    expect(trail([], 'Tenantry documentation')).toEqual([['Docs', '/docs']]);
    expect(trail(['core'], 'Tenantry documentation')).toEqual([
      ['Docs', '/docs'],
      ['Tenantry Core', '/docs/core'],
    ]);
    expect(trail(['pro', 'api', 'hangfire'], 'HangfireExtensions')).toEqual([
      ['Docs', '/docs'],
      ['Tenantry Pro', '/docs/pro'],
      ['API reference', '/docs/pro/api'],
      ['HangfireExtensions', '/docs/pro/api/hangfire'],
    ]);
  });
});
