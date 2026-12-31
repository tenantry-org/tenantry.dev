'use client';

import { FormEvent, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FORM_ERROR_ID, FormError } from '@/components/authentication/form-error';
import { setNewPassword } from '@/app/reset-password/actions';

interface Props {
  title?: string;
  /** The page to continue to, such as the checkout. */
  next?: string;
}

export function ResetPasswordForm({ title = 'Choose a new password', next }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    startTransition(async () => {
      // On success the action redirects.
      const result = await setNewPassword(password, next);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className={'flex flex-col gap-5'}>
      <h1 className={'text-2xl font-semibold tracking-tight'}>{title}</h1>
      <div className={'grid w-full items-center gap-1.5'}>
        <Label className={'leading-5'} htmlFor={'password'}>
          Password
        </Label>
        <Input
          type={'password'}
          id={'password'}
          autoComplete={'new-password'}
          minLength={8}
          required={true}
          aria-describedby={error ? FORM_ERROR_ID : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className={'grid w-full items-center gap-1.5'}>
        <Label className={'leading-5'} htmlFor={'confirmation'}>
          Confirm password
        </Label>
        <Input
          type={'password'}
          id={'confirmation'}
          autoComplete={'new-password'}
          minLength={8}
          required={true}
          aria-describedby={error ? FORM_ERROR_ID : undefined}
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <Button type={'submit'} className={'w-full'} disabled={pending} aria-busy={pending}>
        {pending ? 'Saving…' : 'Save password'}
      </Button>
    </form>
  );
}
