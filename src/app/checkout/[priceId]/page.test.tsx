import { prerender } from 'react-dom/static';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import CheckoutPage from './page';

const getCurrentUser = vi.hoisted(() => vi.fn());
const redirect = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`Redirect to ${url}`);
  }),
);
const getCurrentSubscription = vi.hoisted(() => vi.fn());
vi.mock('@/server/db/current-user', () => ({ getCurrentUser }));
vi.mock('@/server/billing/pro-pages', () => ({ getCurrentSubscription }));
vi.mock('next/navigation', () => ({ redirect, notFound: vi.fn() }));
vi.mock('@/lib/public-config', () => ({
  publicConfig: () => ({ checkoutEnabled: true, paddle: { prices: { month: 'pri_month', year: 'pri_year' } } }),
}));
vi.mock('@/components/checkout/checkout-contents', () => ({
  CheckoutContents: ({ userEmail }: { userEmail: string }) => <p>{`Checkout for ${userEmail}`}</p>,
}));

async function render(): Promise<string> {
  const page = <CheckoutPage params={Promise.resolve({ priceId: 'pri_month' })} />;
  // A redirect thrown inside the Suspense boundary is reported here rather than failing the render.
  const { prelude } = await prerender(page, { onError: () => undefined });
  return new Response(prelude).text();
}

describe('CheckoutPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentSubscription.mockResolvedValue(null);
  });

  it('does not open a checkout for a current subscriber, who would pay twice', async () => {
    getCurrentUser.mockResolvedValue({ email: 'buyer@example.com' });
    getCurrentSubscription.mockResolvedValue('renewing');

    const html = await render();

    expect(html).not.toContain('Checkout for');
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('You already have Tenantry Pro');
    expect(html).toContain('href="/dashboard/pro/billing"');
  });

  it('opens it with a notice when their subscription is set to end', async () => {
    getCurrentUser.mockResolvedValue({ email: 'buyer@example.com' });
    getCurrentSubscription.mockResolvedValue('ending');

    const html = await render();

    expect(html).toContain('Checkout for buyer@example.com');
    expect(html).toContain('Your current subscription is set to end');
  });

  it('opens it when their subscription cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getCurrentUser.mockResolvedValue({ email: 'buyer@example.com' });
    getCurrentSubscription.mockRejectedValue(new Error('timeout'));

    await expect(render()).resolves.toContain('Checkout for buyer@example.com');
  });

  it('opens the checkout with a signed-in buyer’s email', async () => {
    getCurrentUser.mockResolvedValue({ email: 'buyer@example.com' });

    const html = await render();

    expect(html).toContain('Checkout for buyer@example.com');
    expect(html.replaceAll('<!-- -->', '')).toMatch(/<h1[^>]*>Subscribe to Tenantry Pro</);
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sends the buyer to sign up while Auth cannot be reached, rather than failing the page', async () => {
    getCurrentUser.mockRejectedValue(new AuthRetryableFetchError('fetch failed', 0));

    await render();

    expect(redirect).toHaveBeenCalledWith('/signup?next=%2Fcheckout%2Fpri_month');
  });
});
