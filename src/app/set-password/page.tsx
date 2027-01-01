import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/shared/auth-shell';
import { ResetPasswordForm } from '@/components/authentication/reset-password-form';
import { getCurrentUser } from '@/server/db/current-user';
import { sitePath } from '@/lib/site-path';

export const metadata = { title: 'Choose a password | Tenantry' };

interface Props {
  searchParams: Promise<{ next?: string }>;
}

// Reached from the confirmation link of a new account, which signs the customer in through /auth/callback first. The
// password is chosen here, not on the sign-up page, as only now is the address known to be theirs.
export default function SetPasswordPage({ searchParams }: Props) {
  return (
    <AuthShell footer={<>Your email address is confirmed. Choose a password to finish creating your account.</>}>
      <Suspense>
        <SignedIn searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignedIn({ searchParams }: Props) {
  const next = sitePath((await searchParams).next);
  if (!(await getCurrentUser())) redirect('/forgot-password?signup=1');
  return <ResetPasswordForm title={'Choose a password'} next={next ?? undefined} />;
}
