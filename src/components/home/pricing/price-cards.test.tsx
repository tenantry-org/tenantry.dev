import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BILLING_INTERVALS } from '@/constants/billing-intervals';
import { PriceCards } from './price-cards';
import { PricingSection } from './pricing-section';

const config = vi.hoisted(() => ({ checkoutEnabled: true }));
vi.mock('@/lib/public-config', () => ({
  publicConfig: () => ({ ...config, paddle: { prices: { month: 'pri_01month', year: 'pri_01year' } } }),
}));

const render = (checkoutEnabled: boolean) => {
  config.checkoutEnabled = checkoutEnabled;
  return renderToStaticMarkup(
    <PriceCards
      option={BILLING_INTERVALS[0]}
      prices={{ status: 'idle' }}
      onLocalise={() => undefined}
      basePrice={'£15'}
      proLink={true}
    />,
  );
};

describe('PricingSection', () => {
  it('opens on the yearly plan, with what it saves and its price for each month', () => {
    config.checkoutEnabled = true;
    const html = renderToStaticMarkup(
      <PricingSection
        basePrices={{ month: '£25', year: '£250', yearlySaving: '2 months free', yearByMonth: '£20.83' }}
        proLink={true}
      />,
    ).replaceAll('<!-- -->', '');

    expect(html).toContain('href="/checkout/pri_01year"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Yearly, 2 months free</);
    expect(html).toContain('>£250<');
    expect(html).toContain('About £20.83 a month, paid once a year.');
    expect(html).not.toContain('>£25<');
  });
});

describe('PriceCards', () => {
  it('sells Pro at the chosen price once checkout is on', () => {
    expect(render(true)).toContain('href="/checkout/pri_01month"');
    expect(render(true)).not.toContain('not on sale yet');
  });

  it.each(BILLING_INTERVALS)('says what a $label subscriber keeps, beside the price', (option) => {
    config.checkoutEnabled = true;
    const html = renderToStaticMarkup(
      <PriceCards
        option={option}
        prices={{ status: 'idle' }}
        onLocalise={() => undefined}
        basePrice={'£15'}
        proLink={true}
      />,
    );

    expect(html).toContain(option.keeps);
    expect(html).toContain('href="/pro#subscription-ends"');
  });

  it('gives an address to write to before that, not a button that does nothing', () => {
    const html = render(false);

    expect(html).toContain('Tenantry Pro is not on sale yet.');
    expect(html).toContain(
      'href="mailto:support@tenantry.dev?subject=Tell%20me%20when%20Tenantry%20Pro%20is%20on%20sale"',
    );
    expect(html).not.toContain('/checkout/');
    expect(html).not.toContain('disabled=""');
  });
});
