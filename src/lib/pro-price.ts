import type { BillingInterval } from '@/lib/public-config';

/** Pro's price for each billing interval as Paddle holds it, before it is localised for a visitor: '£15'. */
export type BasePrices = Record<BillingInterval, string> & {
  /** How much less a year costs than twelve months, in whole percent rounded down, or null when it is not less. */
  yearlySaving: number | null;
};

interface UnitPrice {
  amount: string;
  currencyCode: string;
}

/** BasePrices.yearlySaving, from the two prices as Paddle gives them. */
export function yearlySaving(month: UnitPrice, year: UnitPrice): number | null {
  if (month.currencyCode !== year.currencyCode) return null;
  const twelveMonths = 12 * Number(month.amount);
  const percent = Math.floor((100 * (twelveMonths - Number(year.amount))) / twelveMonths);
  return percent >= 1 ? percent : null;
}

/** Said wherever the base price stands in for the visitor's own. */
export const CHECKOUT_PRICE_NOTE = 'The checkout shows the price in your currency, with any tax.';

/**
 * A Paddle amount, in the currency's lowest unit as Paddle gives it ('1500' for £15.00), formatted without a zero
 * fraction: '£15', '£15.50', '¥1,500'.
 */
export function formatBasePrice(amount: string, currencyCode: string): string {
  const digits = new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode }).resolvedOptions()
    .maximumFractionDigits;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
    trailingZeroDisplay: 'stripIfInteger',
  }).format(Number(amount) / 10 ** (digits ?? 2));
}

/** Pro's price as a sentence, for text that has no price card: the Pro page's questions and llms.txt. */
export function basePriceSentence(prices: Pick<BasePrices, BillingInterval>): string {
  return `Pro costs ${prices.month} a month or ${prices.year} a year for your whole company. ${CHECKOUT_PRICE_NOTE}`;
}
