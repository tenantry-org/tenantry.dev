'use client';

import { Button } from '@/components/ui/button';
import { FormEvent, useState, useTransition } from 'react';
import { AuthenticationForm } from '@/components/authentication/authentication-form';
import { signup } from '@/app/signup/actions';
import { FormError } from '@/components/authentication/form-error';
import { useCaptcha } from '@/components/authentication/captcha';

interface Props {
  /** The page the confirmation link continues to, such as the checkout. */
  next?: string;
}

export function SignupForm({ next }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  // Sending the confirmation email can take a few seconds; the button says so and ignores further clicks.
  const [pending, startTransition] = useTransition();
  const captcha = useCaptcha();

  function handleSignup(event: FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await signup({ email, password, captchaToken: captcha.token ?? undefined }, next);
      if ('error' in result) {
        setError(result.error);
        captcha.reset();
      } else setSentTo(email);
    });
  }

  if (sentTo) {
    return (
      <div className={'flex flex-col gap-4'}>
        <h1 className={'text-2xl font-semibold tracking-tight'}>Check your email</h1>
        <p className={'text-muted-foreground'}>
          We sent a confirmation link to <span className={'font-medium text-foreground'}>{sentTo}</span>. Open it to
          finish creating your account. If you already have an account with this address, log in instead.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSignup} className={'flex flex-col gap-5'}>
      <h1 className={'text-2xl font-semibold tracking-tight'}>Create an account</h1>
      <p className={'text-sm text-muted-foreground'}>
        You need an account to buy Tenantry Pro. Your subscription, licence key and feed tokens are managed from it.
      </p>
      <AuthenticationForm
        email={email}
        onEmailChange={(email) => setEmail(email)}
        password={password}
        onPasswordChange={(password) => setPassword(password)}
        newPassword={true}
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
        {pending ? 'Creating your account…' : 'Sign up'}
      </Button>
    </form>
  );
}
