// Derived from Paddle's paddle-nextjs-starter-kit (Apache-2.0) and modified: see NOTICE.
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { FORM_ERROR_ID } from '@/components/authentication/form-error';

interface Props {
  email: string;
  password: string;
  onEmailChange: (email: string) => void;
  onPasswordChange: (password: string) => void;
  /** Whether this is a new password, as on sign-up: the field then takes at least 8 characters, as Supabase Auth requires. */
  newPassword?: boolean;
  /** Whether the form shows a FormError, which then describes the fields. */
  hasError?: boolean;
}

export function AuthenticationForm({ email, onEmailChange, onPasswordChange, password, newPassword, hasError }: Props) {
  const describedBy = hasError ? FORM_ERROR_ID : undefined;

  return (
    <>
      <div className="grid w-full items-center gap-1.5">
        <Label className={'leading-5'} htmlFor="email">
          Email address
        </Label>
        <Input
          type="email"
          id="email"
          autoComplete={'username'}
          required={true}
          aria-describedby={describedBy}
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
        />
      </div>
      <div className="grid w-full items-center gap-1.5">
        <Label className={'leading-5'} htmlFor="password">
          Password
        </Label>
        <Input
          type="password"
          id="password"
          autoComplete={newPassword ? 'new-password' : 'current-password'}
          minLength={newPassword ? 8 : undefined}
          required={true}
          aria-describedby={describedBy}
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
        />
      </div>
    </>
  );
}
