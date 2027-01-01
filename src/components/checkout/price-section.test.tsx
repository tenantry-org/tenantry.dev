import { renderToStaticMarkup } from 'react-dom/server';
import type { CheckoutEventsData } from '@paddle/paddle-js/types/checkout/events';
import { describe, expect, it } from 'vitest';
import { PriceSection } from './price-section';

const checkout = (interval: 'month' | 'year', total: number) =>
  ({
    currency_code: 'GBP',
    items: [{ price_name: 'Pro', billing_cycle: { interval, frequency: 1 } }],
    totals: { subtotal: total, tax: 0, total },
    recurring_totals: { subtotal: total, tax: 0, total },
  }) as unknown as CheckoutEventsData;

describe('PriceSection', () => {
  it.each([
    ['month', 25, '£25.00 monthly', 'Renews automatically monthly until you cancel'],
    ['year', 250, '£250.00 yearly', 'Renews automatically yearly until you cancel'],
  ] as const)(
    'gives the recurring price and the renewal on every screen size, billed by the %s',
    (interval, total, price, renewal) => {
      const html = renderToStaticMarkup(<PriceSection checkoutData={checkout(interval, total)} />);
      // One block is hidden on a phone, and the other on anything wider.
      const [, wide, narrow] = html.split(/<div class="(?:hidden md:block|block md:hidden)">/);

      for (const block of [wide, narrow]) {
        const text = block.replaceAll('<!-- -->', '');
        expect(text).toContain(`then ${price}`);
        expect(text).toContain(renewal);
        expect(text.match(/Order summary/g)).toHaveLength(1);
      }
    },
  );
});
