import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import NotFound from './not-found';

it('says there is no page, on the site’s own page, with ways on', () => {
  const html = renderToStaticMarkup(<NotFound />);

  expect(html).toContain('Page not found</h1>');
  expect(html).toContain('href="/docs"');
  expect(html).toContain('href="/"');
  expect(html).toContain('id="main"');
});
