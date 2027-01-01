import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Header from './header';

vi.mock('./account-button', () => ({ AccountButton: () => null }));

describe('Header', () => {
  it('starts with a link past itself', () => {
    expect(/<a [^>]*href="([^"]+)"/.exec(renderToStaticMarkup(<Header />))?.[1]).toBe('#main');
  });

  it('links Docs and Pro on a phone, where the nav is hidden', () => {
    const phoneLinks = [...renderToStaticMarkup(<Header />).matchAll(/<a class="[^"]*md:hidden"[^>]*href="([^"]+)"/g)];

    expect(phoneLinks.map((match) => match[1])).toEqual(['/docs', '/pro']);
  });
});
