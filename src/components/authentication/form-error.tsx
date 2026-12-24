/** The id of a form's FormError, for the fields' aria-describedby while one shows. */
export const FORM_ERROR_ID = 'form-error';

/**
 * Why a form was not accepted, above its submit button. It stays until the next submission, unlike a toast, since it can
 * ask the reader to go and do something first, such as confirm their email address.
 */
export function FormError({ message }: Readonly<{ message: string | null }>) {
  if (!message) return null;

  return (
    <p
      id={FORM_ERROR_ID}
      role={'alert'}
      className={'rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm'}
    >
      {message}
    </p>
  );
}
