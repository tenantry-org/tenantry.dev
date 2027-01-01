import { prerender } from 'react-dom/static';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SetPasswordPage from './page';

const getCurrentUser = vi.hoisted(() => vi.fn());
const redirect = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`Redirect to ${url}`);
  }),
);
vi.mock('@/server/db/current-user', () => ({ getCurrentUser }));
vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/components/authentication/reset-password-form', () => ({
  ResetPasswordForm: ({ next }: { next?: string }) => <form data-next={next} />,
}));

async function render(next?: string): Promise<string> {
  const page = <SetPasswordPage searchParams={Promise.resolve({ next })} />;
  const { prelude } = await prerender(page, { onError: () => undefined });
  return new Response(prelude).text();
}

describe('SetPasswordPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCurrentUser.mockResolvedValue({ id: 'user_1' });
  });

  it('shows the form, which continues to the page the sign-up was for', async () => {
    expect(await render('/checkout/pri_1')).toContain('data-next="/checkout/pri_1"');
  });

  it('continues to no page off the site', async () => {
    expect(await render('//evil.example')).toContain('<form>');
  });

  it('sends a visitor with no session to ask for a link', async () => {
    getCurrentUser.mockResolvedValue(null);
    await render();
    expect(redirect).toHaveBeenCalledWith('/forgot-password?signup=1');
  });
});
