import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { createUserClient } from '@/server/db/user-client';
import { markSignedUp, type SignUpMethod } from '@/lib/signed-up';
import { sitePath } from '@/lib/site-path';

// How long after its account was created a GitHub sign-in still counts as the one that created it. GitHub's own page
// comes before that, so only the redirects back to the site are in between.
const NEW_ACCOUNT_MS = 60_000;

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  // Where the link continues: the `next` page the site put in it, or the home page.
  const page = sitePath(searchParams.get('next')) ?? '/';

  if (code) {
    const supabase = await createUserClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const destination = new URL(page, origin);
      const method = signUpCompleted(page, searchParams, data.user);
      return NextResponse.redirect(method ? markSignedUp(destination, method) : destination);
    }
  }

  // The link could not sign the user in: opened in another browser than the one that asked for it, used twice, or
  // expired. A new account then has no password yet, whether or not its address is confirmed, and a reset link confirms
  // it and lets the customer choose one.
  if (page.startsWith('/set-password')) return NextResponse.redirect(`${origin}/forgot-password?signup=1`);
  if (page.startsWith('/reset-password')) return NextResponse.redirect(`${origin}/forgot-password?expired=1`);
  return NextResponse.redirect(`${origin}/login?error=link`);
}

/**
 * How the account was created, if this sign-in completes its sign-up, or null. A confirmation link opens /set-password.
 * One that could not sign its owner in led them to a reset link, which says so (requestPasswordReset). GitHub has no
 * confirmation step, so there it is the sign-in that created the account.
 */
function signUpCompleted(page: string, link: URLSearchParams, user: User): SignUpMethod | null {
  if (page.startsWith('/set-password') || link.has('signup')) return 'email';
  const age = Date.now() - Date.parse(user.created_at);
  return user.app_metadata.provider === 'github' && age < NEW_ACCOUNT_MS ? 'github' : null;
}
