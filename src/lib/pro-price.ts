import type { BillingInterval } from '@/lib/public-config';

/** Pro's price for each billing interval as Paddle holds it, before it is localised for a visitor: '£25'. */
export type BasePrices = Record<BillingInterval, string> & {
  /** What a year saves over twelve months, such as '2 months free' or 'save 15%', or null when it saves nothing. */
  yearlySaving: string | null;
  /** The yearly price for each month, rounded to the currency's lowest unit: '£20.83'. */
  yearByMonth: string;
};

interface UnitPrice {
  amount: string;
  currencyCode: string;
}

/** BasePrices.yearlySaving, from the two prices as Paddle gives them. */
export function yearlySaving(month: UnitPrice, year: UnitPrice): string | null {
  if (month.currencyCode !== year.currencyCode) return null;
  const saved = 12 * Number(month.amount) - Number(year.amount);
  const months = saved / Number(month.amount);
  if (months >= 1 && Number.isInteger(months)) return months === 1 ? '1 month free' : `${months} months free`;

  // Rounded down, never up.
  const percent = Math.floor((100 * saved) / (12 * Number(month.amount)));
  return percent >= 1 ? `save ${percent}%` : null;
}

/** Said wherever the base price stands in for the visitor's own. */
export const CHECKOUT_PRICE_NOTE = 'The checkout shows the price in your currency, with any tax.';

/**
 * A Paddle amount, in the currency's lowest unit as Paddle gives it ('2500' for £25.00), formatted without a zero
 * fraction: '£25', '£25.50', '¥2,500'.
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
