import { describe, expect, it, vi } from 'vitest';
import { getBasePrices } from './get-base-prices';

function paddleWith(taxMode: string) {
  const unitPrices: Record<string, { amount: string; currencyCode: string }> = {
    pri_month: { amount: '2500', currencyCode: 'GBP' },
    pri_year: { amount: '25000', currencyCode: 'GBP' },
  };
  const get = vi.fn(async (id: string) => ({ id, unitPrice: unitPrices[id], taxMode }));
  return { get, paddle: { prices: { get } } as unknown as Parameters<typeof getBasePrices>[1] };
}

describe('getBasePrices', () => {
  it("formats the unit price of each configured price, in the price's own currency", async () => {
    const { get, paddle } = paddleWith('location');

    const prices = await getBasePrices({ month: 'pri_month', year: 'pri_year' }, paddle);

    expect(prices).toEqual({ month: '£25', year: '£250', yearlySaving: '2 months free', yearByMonth: '£20.83' });
    expect(get.mock.calls.map(([id]) => id)).toEqual(['pri_month', 'pri_year']);
  });

  it.each([
    ['internal', '£25'],
    ['location', '£25'],
    ['external', '£25 plus VAT'],
    ['account_setting', '£25 plus VAT'],
  ])('shows a bare price only when it includes the tax a UK buyer pays: %s', async (taxMode, month) => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const prices = await getBasePrices({ month: 'pri_month', year: 'pri_year' }, paddleWith(taxMode).paddle);

    expect(prices.month).toBe(month);
    expect(logged).toHaveBeenCalledTimes(month === '£25' ? 0 : 2);
    logged.mockRestore();
  });
});
