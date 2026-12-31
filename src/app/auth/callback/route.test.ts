import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn() }));
vi.mock('@/server/db/user-client', () => ({ createUserClient: async () => ({ auth }) }));

const callback = (query: string) => GET(new Request(`https://tenantry.dev/auth/callback?${query}`));

beforeEach(() => {
  auth.exchangeCodeForSession.mockResolvedValue({ error: null });
});

describe('the auth callback', () => {
  it('continues to the page the link names', async () => {
    const response = await callback('code=c&next=/dashboard/pro');
    expect(response.headers.get('location')).toBe('https://tenantry.dev/dashboard/pro');
  });

  it('keeps the query string of the page', async () => {
    const response = await callback(`code=c&next=${encodeURIComponent('/dashboard/pro?tab=install')}`);
    expect(response.headers.get('location')).toBe('https://tenantry.dev/dashboard/pro?tab=install');
  });

  it('goes home when the link names no page', async () => {
    const response = await callback('code=c');
    expect(response.headers.get('location')).toBe('https://tenantry.dev/');
  });

  it.each([
    '//evil.example',
    '//',
    '/\\',
    '/\\evil.example',
    '/\t/evil.example',
    '@evil.example',
    '.evil.example',
    'https://evil.example/dashboard',
    'javascript:alert(1)',
  ])('goes home for a next that is not a page on the site: %j', async (next) => {
    const response = await callback(`code=c&next=${encodeURIComponent(next)}`);
    expect(response.headers.get('location')).toBe('https://tenantry.dev/');
  });

  it('sends a link that cannot sign in to the login page', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: { message: 'expired' } });
    const response = await callback('code=c&next=/dashboard/pro');
    expect(response.headers.get('location')).toBe('https://tenantry.dev/login?error=link');
  });

  it.each([
    ['a new account', '/set-password?next=%2Fcheckout%2Fpri_1', '/forgot-password?signup=1'],
    ['a password reset', '/reset-password', '/forgot-password?expired=1'],
  ])(
    'sends a link for %s that cannot sign in to ask for another, as there is no password to log in with',
    async (_, next, to) => {
      auth.exchangeCodeForSession.mockResolvedValue({ error: { message: 'expired' } });
      const response = await callback(`code=c&next=${encodeURIComponent(next)}`);
      expect(response.headers.get('location')).toBe(`https://tenantry.dev${to}`);
    },
  );
});
