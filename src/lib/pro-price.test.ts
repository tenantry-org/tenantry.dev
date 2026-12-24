import { describe, expect, it } from 'vitest';
import { basePriceSentence, formatBasePrice, yearlySaving } from './pro-price';

describe('formatBasePrice', () => {
  it("reads Paddle's amount in the currency's lowest unit, and leaves out a zero fraction", () => {
    expect(formatBasePrice('1500', 'GBP')).toBe('£15');
    expect(formatBasePrice('1550', 'GBP')).toBe('£15.50');
    expect(formatBasePrice('15000', 'USD')).toBe('$150');
  });

  it('reads a currency with no minor unit as whole units', () => {
    expect(formatBasePrice('1500', 'JPY')).toBe('¥1,500');
  });
});

describe('yearlySaving', () => {
  const gbp = (amount: string) => ({ amount, currencyCode: 'GBP' });

  it('is what a year saves over twelve months, in whole percent, never rounded up', () => {
    expect(yearlySaving(gbp('1500'), gbp('15000'))).toBe(16);
    expect(yearlySaving(gbp('1000'), gbp('9000'))).toBe(25);
  });

  it('is null when a year costs no less, or in another currency', () => {
    expect(yearlySaving(gbp('1500'), gbp('18000'))).toBeNull();
    expect(yearlySaving(gbp('1500'), gbp('20000'))).toBeNull();
    expect(yearlySaving(gbp('1500'), { amount: '150', currencyCode: 'USD' })).toBeNull();
  });
});

describe('basePriceSentence', () => {
  it('names both prices and says the checkout shows the visitor’s own', () => {
    expect(basePriceSentence({ month: '£15', year: '£150' })).toBe(
      'Pro costs £15 a month or £150 a year for your whole company. ' +
        'The checkout shows the price in your currency, with any tax.',
    );
  });
});
