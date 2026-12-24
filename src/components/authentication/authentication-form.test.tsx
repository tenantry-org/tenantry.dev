import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AuthenticationForm } from './authentication-form';
import { FormError } from './form-error';

const fields = (hasError: boolean) =>
  renderToStaticMarkup(
    <AuthenticationForm
      email={''}
      password={''}
      onEmailChange={() => undefined}
      onPasswordChange={() => undefined}
      hasError={hasError}
    />,
  );

describe('the sign-in forms', () => {
  it('asks for both fields, so an empty form is not sent', () => {
    expect(fields(false).match(/<input[^>]* required=""/g)).toHaveLength(2);
    expect(fields(false)).not.toContain('aria-describedby');
  });

  it('shows an error on the page, announced and tied to the fields', () => {
    const error = renderToStaticMarkup(<FormError message={'Confirm your email address first.'} />);

    expect(error).toMatch(/^<p id="form-error" role="alert"[^>]*>Confirm your email address first\.<\/p>$/);
    expect(fields(true).match(/aria-describedby="form-error"/g)).toHaveLength(2);
    expect(renderToStaticMarkup(<FormError message={null} />)).toBe('');
  });
});
