import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PaddleSettings, PaddleState } from '@/hooks/use-paddle';
import { CheckoutContents } from './checkout-contents';

const usePaddle = vi.hoisted(() => vi.fn<(settings: () => PaddleSettings) => PaddleState>());
vi.mock('@/hooks/use-paddle', () => ({ usePaddle }));

describe('CheckoutContents', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens the inline checkout without the field for adding a discount code: no discount is offered', () => {
    usePaddle.mockReturnValue({ status: 'loading' });
    vi.stubGlobal('window', { location: { origin: 'https://example.com' } });

    renderToStaticMarkup(<CheckoutContents priceId={'pri_01month'} userEmail={'buyer@example.com'} />);
    const settings = usePaddle.mock.calls[0][0]().checkout?.settings;

    expect(settings).toMatchObject({
      displayMode: 'inline',
      showAddDiscounts: false,
      successUrl: 'https://example.com/checkout/success',
    });
  });

  it('says that subscribing accepts the Terms and the EULA, and links the refund policy', () => {
    usePaddle.mockReturnValue({ status: 'loading' });

    const html = renderToStaticMarkup(<CheckoutContents priceId={'pri_01month'} userEmail={'buyer@example.com'} />);

    expect(html).toMatch(/Subscribing accepts the <a [^>]*href="\/legal\/terms"/);
    expect(html).toMatch(/href="\/legal\/eula"[^>]*>Tenantry Pro EULA</);
    expect(html).toMatch(
      /full refund within 30 days of your first purchase \(<a [^>]*href="\/legal\/refunds"[^>]*>refund policy</,
    );
  });

  it('states the rule for releases before 1.0 with its earliest date, not a beta label', () => {
    usePaddle.mockReturnValue({ status: 'loading' });

    const html = renderToStaticMarkup(<CheckoutContents priceId={'pri_01month'} userEmail={'buyer@example.com'} />);

    expect(html).toContain('Until 1.0, no earlier than 10 May 2027, a minor release can change the API.');
    expect(html).not.toMatch(/beta/i);
  });
});
