/** How a new account was created. */
export type SignUpMethod = 'email' | 'github';

/**
 * Marks the first page a new account opens (src/app/auth/callback/route.ts), so that the browser counts the sign-up
 * there (components/authentication/sign-up-count.tsx). It is counted in the browser, like every other event, because a
 * content blocker is to stop all of our analytics (privacy policy, section 4).
 */
const SIGNED_UP = 'signed-up';

/** `page` with the mark. */
export function markSignedUp(page: URL, method: SignUpMethod): URL {
  const marked = new URL(page);
  marked.searchParams.set(SIGNED_UP, method);
  return marked;
}

/**
 * What to count at `address`, and the address without the mark, or null for a page with no mark: how the account was
 * created, and whether its owner was on the way to the checkout (after choosing a password, for an email account).
 */
export function signedUp(
  address: string,
): { event: { method: SignUpMethod; next: 'checkout' | 'other' }; page: string } | null {
  const url = new URL(address);
  const method = url.searchParams.get(SIGNED_UP);
  if (method !== 'email' && method !== 'github') return null;

  url.searchParams.delete(SIGNED_UP);
  return {
    event: { method, next: signUpDestination(url.searchParams.get('next') ?? url.pathname) },
    page: `${url.pathname}${url.search}${url.hash}`,
  };
}

/** Where a sign-up continues, as the sign-up events give it: never the address itself. */
export function signUpDestination(next: string | undefined): 'checkout' | 'other' {
  return next?.startsWith('/checkout/') ? 'checkout' : 'other';
}
