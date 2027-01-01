import 'server-only';
import { cacheLife, io } from 'next/cache';
import type { Price } from '@paddle/paddle-node-sdk';
import { type BasePrices, formatBasePrice, yearlySaving } from '@/lib/pro-price';
import { serverConfig } from '@/server/config/server-config';
import { getPaddleInstance } from '@/server/integrations/paddle/get-paddle-instance';

/**
 * Pro's monthly and yearly prices as Paddle holds them: each price's unit price, in its base currency. A price that does
 * not include the tax a UK buyer pays says so, since a price shown to consumers must include it.
 */
export async function getBasePrices(
  priceIds = serverConfig().paddle.prices,
  paddle = getPaddleInstance(),
): Promise<BasePrices> {
  const [month, year] = await Promise.all([priceIds.month, priceIds.year].map((id) => paddle.prices.get(id)));
  return {
    month: unitPrice(month),
    year: unitPrice(year),
    yearlySaving: yearlySaving(month.unitPrice, year.unitPrice),
    yearByMonth: formatBasePrice(String(Math.round(Number(year.unitPrice.amount) / 12)), year.unitPrice.currencyCode),
  };
}

/**
 * Pro's base prices, read from Paddle at most once an hour, or null, logged, when Paddle cannot be read. Never throws.
 * It reads them only when a page is requested, so a page that shows them prerenders without them and streams them in.
 */
export async function basePricesOrNull(): Promise<BasePrices | null> {
  await io(); // the build has no server configuration, so it cannot read Paddle
  try {
    return await cachedBasePrices();
  } catch (error) {
    console.error('Paddle: the base prices could not be read:', error);
    return null;
  }
}

// A failure throws out of the cache, so it is not kept: the next request asks Paddle again.
async function cachedBasePrices(): Promise<BasePrices> {
  'use cache';
  cacheLife('hours');
  return getBasePrices();
}

// `internal` includes tax everywhere, and `location` wherever prices usually do, such as the UK and the EU. The others
// add it at the checkout, or leave it to the account's default, which the price does not show.
function unitPrice(price: Price): string {
  const amount = formatBasePrice(price.unitPrice.amount, price.unitPrice.currencyCode);
  if (price.taxMode === 'internal' || price.taxMode === 'location') return amount;

  console.error(`Paddle: price ${price.id} has tax mode ${price.taxMode}; set it to location, so it includes UK VAT.`);
  return `${amount} plus VAT`;
}
