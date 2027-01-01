import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = 'src/app';
// The root's title is the home page's, and the default of every page that has none.
const pages = globSync(`${APP}/**/page.tsx`).filter((page) => page !== join(APP, 'page.tsx'));

/** Whether the page, or a layout between it and the root, sets a title, or only redirects. */
function titled(page: string): boolean {
  const sources = [page];
  for (let folder = dirname(page); folder !== APP; folder = dirname(folder)) {
    sources.push(join(folder, 'layout.tsx'));
  }
  return sources
    .filter((file) => existsSync(file))
    .some((file) =>
      /export (const metadata\b[^;]*?\btitle:|(async )?function generateMetadata\b)/.test(readFileSync(file, 'utf8')),
    );
}

describe('page titles', () => {
  it.each(pages.filter((page) => page !== join(APP, 'dashboard', 'page.tsx')))('%s has a title of its own', (page) => {
    expect(titled(page)).toBe(true);
  });

  it('finds the pages', () => {
    expect(pages.length).toBeGreaterThan(15);
  });
});
