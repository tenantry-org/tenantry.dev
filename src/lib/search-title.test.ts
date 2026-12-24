import { existsSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { pagesWithSearchTitle, searchTitle, titleSuffix } from './search-title';

it('names the technology in the title of a guide that leaves it out, and keeps any other', () => {
  expect(searchTitle(['pro', 'hangfire'])).toBe('Multi-tenant Hangfire jobs');
  expect(searchTitle(['core', 'getting-started'])).toBeNull();
});

// Needs the synced docs (pnpm sync:docs), which a checkout without them does not have.
it.skipIf(!existsSync('content/docs/(latest)/core'))('names only guides that exist', () => {
  expect(pagesWithSearchTitle.filter((page) => !existsSync(`content/docs/(latest)/${page}.md`))).toEqual([]);
});

describe('titleSuffix', () => {
  it('names the product, so that the same guide of Core and of Pro has a title of its own', () => {
    expect(titleSuffix(['core', 'getting-started'])).toBe('Tenantry Core');
    expect(titleSuffix(['pro', 'getting-started'])).toBe('Tenantry Pro');
    expect(titleSuffix([])).toBe('Tenantry docs');
  });
});
