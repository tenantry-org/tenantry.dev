import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PricesState } from '@/hooks/use-paddle-prices';
import { PriceAmount } from './price-amount';

const render = (prices: PricesState, basePrice: string | null | undefined = null) =>
  renderToStaticMarkup(
    <PriceAmount
      prices={prices}
      onLocalise={() => undefined}
      basePrice={basePrice}
      priceId={'pri_01month'}
      priceSuffix={'per month'}
    />,
  );

describe('PriceAmount', () => {
  it("shows the price's localised total, without a zero fraction, in place of the base price, and that it includes tax", () => {
    const html = render({ status: 'ready', prices: { pri_01month: '€30.00', pri_01year: '€300.00' } }, '£15');

    expect(html).toContain('€30<');
    expect(html).not.toContain('€300');
    expect(html).not.toContain('£15');
    expect(html).not.toContain('your currency');
    expect(html).toContain('per month. Includes any tax for your country.');
  });

  it('shows the base price, and that the checkout shows the visitor’s own, until Paddle.js does or if it cannot', () => {
    for (const prices of [{ status: 'idle' }, { status: 'loading' }, { status: 'failed' }] as PricesState[]) {
      const html = render(prices, '£15');

      expect(html).toContain('£15<');
      expect(html).toContain('per month. The checkout shows the price in your currency, with any tax.');
      expect(html).not.toContain('The price could not be loaded');
    }
  });

  it('offers the price in the visitor’s currency, which loads Paddle.js, instead of loading it unasked', () => {
    expect(render({ status: 'idle' }, '£15')).toContain('Show the price in my currency</button>');
    expect(render({ status: 'loading' }, '£15')).toContain('disabled');
    expect(render({ status: 'ready', prices: { pri_01month: '€30' } }, '£15')).not.toContain('<button');
    expect(render({ status: 'failed' }, '£15')).toContain('The price in your currency could not be loaded.');
  });

  it('says when no price could be loaded, instead of loading for ever', () => {
    expect(render({ status: 'failed' })).toContain('The price could not be loaded.');
    expect(render({ status: 'idle' })).toContain('The price could not be loaded.');
    expect(render({ status: 'loading' })).not.toContain('could not be loaded');
  });
});
