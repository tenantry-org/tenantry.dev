import { Suspense } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/shared/auth-shell';
import { ForgotPasswordForm } from '@/components/authentication/forgot-password-form';

export const metadata = { title: 'Reset your password | Tenantry' };

interface Props {
  searchParams: Promise<{ expired?: string; signup?: string }>;
}

export default function ForgotPasswordPage({ searchParams }: Props) {
  return (
    <AuthShell
      footer={
        <>
          Remembered it?{' '}
          <Link href={'/login'} className={'font-medium text-link hover:underline'}>
            Log in
          </Link>
        </>
      }
    >
      <Suspense fallback={<ForgotPasswordForm />}>
        <FormWithNotice searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

// Only the notice depends on the request; the form around it is static.
async function FormWithNotice({ searchParams }: Props) {
  const { expired, signup } = await searchParams;
  if (signup) {
    return (
      <ForgotPasswordForm
        signup
        notice={
          'That link could not sign you in here: it works once, in the browser you signed up in. Enter your email ' +
          'address, and the link we send you finishes creating your account.'
        }
      />
    );
  }
  return (
    <ForgotPasswordForm
      notice={
        expired
          ? 'That reset link could not sign you in here: it works once, in the browser you asked for it in. Request a new one.'
          : undefined
      }
    />
  );
}
