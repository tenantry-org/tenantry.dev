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

  it('is the whole months a year saves over twelve', () => {
    expect(yearlySaving(gbp('2500'), gbp('25000'))).toBe('2 months free');
    expect(yearlySaving(gbp('1000'), gbp('11000'))).toBe('1 month free');
  });

  it('is a whole percentage, never rounded up, when it is not whole months', () => {
    expect(yearlySaving(gbp('2500'), gbp('25500'))).toBe('save 15%');
    expect(yearlySaving(gbp('1000'), gbp('11500'))).toBe('save 4%');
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
