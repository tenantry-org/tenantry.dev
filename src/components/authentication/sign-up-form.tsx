'use client';

import { Button } from '@/components/ui/button';
import { FormEvent, useState, useTransition } from 'react';
import { track } from '@vercel/analytics';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signup } from '@/app/signup/actions';
import { signUpDestination } from '@/lib/signed-up';
import { FORM_ERROR_ID, FormError } from '@/components/authentication/form-error';
import { useCaptcha } from '@/components/authentication/captcha';

interface Props {
  /** The page the confirmation link continues to, such as the checkout. */
  next?: string;
}

export function SignupForm({ next }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  // Sending the confirmation email can take a few seconds; the button says so and ignores further clicks.
  const [pending, startTransition] = useTransition();
  const captcha = useCaptcha();

  function handleSignup(event: FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await signup({ email, captchaToken: captcha.token ?? undefined }, next);
      if ('error' in result) {
        setError(result.error);
        captcha.reset();
      } else {
        setSentTo(email);
        // Counted without the address (privacy policy, section 1). An address that has an account already gets here too:
        // 'Signed up' counts the accounts (sign-up-count.tsx).
        track('Sign-up form sent', { next: signUpDestination(next) });
      }
    });
  }

  if (sentTo) {
    return (
      <div className={'flex flex-col gap-4'}>
        <h1 className={'text-2xl font-semibold tracking-tight'}>Check your email</h1>
        <p className={'text-muted-foreground'}>
          We sent a confirmation link to <span className={'font-medium text-foreground'}>{sentTo}</span>. Open it in
          this browser to choose a password and finish creating your account. If you already have an account with this
          address, log in instead.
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
      <div className={'grid w-full items-center gap-1.5'}>
        <Label className={'leading-5'} htmlFor={'email'}>
          Email address
        </Label>
        <Input
          type={'email'}
          id={'email'}
          autoComplete={'username'}
          required={true}
          aria-describedby={error ? FORM_ERROR_ID : undefined}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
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
