'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { login } from '@/app/login/actions';
import { FormEvent, useState, useTransition } from 'react';
import { AuthenticationForm } from '@/components/authentication/authentication-form';
import { FormError } from '@/components/authentication/form-error';
import { useCaptcha } from '@/components/authentication/captcha';

interface Props {
  /** Shown above the form, such as after a sign-in link that could not be completed. */
  notice?: string;
  /** The page to continue to after logging in, such as the checkout. */
  next?: string;
}

export function LoginForm({ notice, next }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, startTransition] = useTransition();
  const captcha = useCaptcha();

  function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      // On success the action redirects, and the button stays pending until the next page shows.
      const data = await login({ email, password, captchaToken: captcha.token ?? undefined }, next);
      if (data?.error) {
        setError(data.error);
        captcha.reset();
      }
    });
  }

  return (
    <form onSubmit={handleLogin} className={'flex flex-col gap-5'}>
      <h1 className={'text-2xl font-semibold tracking-tight'}>Log in to your account</h1>
      {notice && <p className={'rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground'}>{notice}</p>}
      <AuthenticationForm
        email={email}
        onEmailChange={(email) => setEmail(email)}
        password={password}
        onPasswordChange={(password) => setPassword(password)}
        hasError={error !== null}
      />
      {captcha.element}
      <FormError message={error} />
      <Button
        type={'submit'}
        className={'w-full'}
        disabled={pending || (captcha.required && !captcha.token)}
        aria-busy={pending}
      >
        {pending ? 'Logging in…' : 'Log in'}
      </Button>
      <Link href={'/forgot-password'} className={'text-center text-sm text-link hover:underline'}>
        Forgot your password?
      </Link>
    </form>
  );
}
