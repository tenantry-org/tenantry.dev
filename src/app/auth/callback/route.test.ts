import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn() }));
vi.mock('@/server/db/user-client', () => ({ createUserClient: async () => ({ auth }) }));

const callback = (query: string) => GET(new Request(`https://tenantry.dev/auth/callback?${query}`));

/** Auth's answer for a link that signs in this account: by default one created long ago, by email. */
const signsIn = (provider = 'email', created_at = '2026-01-01T00:00:00Z') =>
  auth.exchangeCodeForSession.mockResolvedValue({
    data: { user: { created_at, app_metadata: { provider } } },
    error: null,
  });

beforeEach(() => void signsIn());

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

  it.each([
    ['a confirmation link', '/set-password?next=%2Fcheckout%2Fpri_1', '', '/set-password?next=%2Fcheckout%2Fpri_1&'],
    ['the reset link that stands in for one', '/reset-password', '&signup=1', '/reset-password?'],
  ])('marks the page %s opens, so the sign-up is counted', async (_, next, more, page) => {
    const response = await callback(`code=c&next=${encodeURIComponent(next)}${more}`);
    expect(response.headers.get('location')).toBe(`https://tenantry.dev${page}signed-up=email`);
  });

  it('marks the page a first sign-in with GitHub opens, and no later one', async () => {
    const location = async () => (await callback('code=c&next=/dashboard/pro')).headers.get('location');

    signsIn('github', new Date(Date.now() - 2_000).toISOString());
    expect(await location()).toBe('https://tenantry.dev/dashboard/pro?signed-up=github');
    signsIn('github', new Date(Date.now() - 3_600_000).toISOString());
    expect(await location()).toBe('https://tenantry.dev/dashboard/pro');
  });

  it('marks nothing for a password reset', async () => {
    const response = await callback('code=c&next=/reset-password');
    expect(response.headers.get('location')).toBe('https://tenantry.dev/reset-password');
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
