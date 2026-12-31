import { NextResponse } from 'next/server';
import { createUserClient } from '@/server/db/user-client';
import { sitePath } from '@/lib/site-path';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  // Where the link continues: the `next` page the site put in it, or the home page.
  const page = sitePath(searchParams.get('next')) ?? '/';

  if (code) {
    const supabase = await createUserClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(page, origin));
    }
  }

  // The link could not sign the user in: opened in another browser than the one that asked for it, used twice, or
  // expired. A new account then has no password yet, whether or not its address is confirmed, and a reset link confirms
  // it and lets the customer choose one.
  if (page.startsWith('/set-password')) return NextResponse.redirect(`${origin}/forgot-password?signup=1`);
  if (page.startsWith('/reset-password')) return NextResponse.redirect(`${origin}/forgot-password?expired=1`);
  return NextResponse.redirect(`${origin}/login?error=link`);
}
