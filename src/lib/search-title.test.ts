import { existsSync } from 'fs';
import { expect, it } from 'vitest';
import { pagesWithSearchTitle, searchTitle } from './search-title';

it('names the technology in the title of a guide that leaves it out, and keeps any other', () => {
  expect(searchTitle(['pro', 'hangfire'])).toBe('Multi-tenant Hangfire jobs');
  expect(searchTitle(['core', 'getting-started'])).toBeNull();
});

// Needs the synced docs (pnpm sync:docs), which a checkout without them does not have.
it.skipIf(!existsSync('content/docs/(latest)/core'))('names only guides that exist', () => {
  expect(pagesWithSearchTitle.filter((page) => !existsSync(`content/docs/(latest)/${page}.md`))).toEqual([]);
});
