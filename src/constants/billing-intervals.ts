import type { BillingInterval } from '@/lib/public-config';

/** A choice on the pricing toggle, and how the price is labelled while it is chosen. */
export interface BillingIntervalOption {
  interval: BillingInterval;
  label: string;
  priceSuffix: string;
  /** What the subscriber keeps after it ends, in one sentence: the EULA, section 2, has the rule. */
  keeps: string;
}

/** In the toggle's order; the pricing opens on the yearly one (pricing-section.tsx). */
export const BILLING_INTERVALS: BillingIntervalOption[] = [
  {
    interval: 'month',
    label: 'Monthly',
    priceSuffix: 'per month',
    keeps:
      'After 12 paid months in total, with or without gaps, every release up to then is yours to keep using if you cancel. Before that, your licence ends with the subscription.',
  },
  {
    interval: 'year',
    label: 'Yearly',
    priceSuffix: 'per year',
    keeps: 'Every release published in the year you pay for is yours to keep using, even if you do not renew.',
  },
];
