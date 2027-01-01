import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { SiteLinks } from './site-links';

it('links the docs to the rest of the site', () => {
  const links = [...renderToStaticMarkup(<SiteLinks />).matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

  expect(links).toEqual(['/pro', '/pro#pricing', '/compare', '/blog']);
});
