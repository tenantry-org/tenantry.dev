import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/dashboard/pro/copy-button';
import { formatDate } from '@/components/dashboard/pro/format-date';
import { CodeBlock, Snippet } from '@/components/dashboard/pro/snippet';
import type { LicenceKeyView } from '@/server/billing/pro-pages';
import { LICENCE_CONFIG_KEY, LICENCE_ENV_VARIABLE, licenceUserSecret } from '@/lib/install-snippets';

/**
 * The customer's licence key, and where Tenantry.Pro reads it from; none until it is issued. Earlier keys, newest first,
 * follow it: a customer has them only when Tenantry Pro's signing key was replaced.
 */
export function LicenceCard({ licenceKeys }: Readonly<{ licenceKeys: LicenceKeyView[] }>) {
  const [current, ...earlier] = licenceKeys;

  return (
    <Card className={'p-6'}>
      <CardHeader className={'p-0'}>
        <CardTitle>Licence key</CardTitle>
      </CardHeader>
      <CardContent className={'p-0 pt-4 flex flex-col gap-3'}>
        {current ? (
          <>
            <p className={'text-sm text-muted-foreground'}>
              The key does not expire, and renewals keep it. Tenantry Pro reads it from the configuration key{' '}
              <code>{LICENCE_CONFIG_KEY}</code>, so keep it out of source control.
            </p>
            <Key value={current.key} name={'Licence key'} />
            {earlier.length > 0 && (
              <div className={'flex flex-col gap-3 border-l-2 border-border pl-4'}>
                <p className={'text-sm text-muted-foreground'}>
                  Use the key above with the newest version. An older version may not know it, and does not start with
                  it: use the key you had before.
                </p>
                {earlier.map(({ key, issuedAt }) => (
                  <div key={key} className={'flex flex-col gap-2'}>
                    <p className={'text-sm font-medium'}>Issued {formatDate(issuedAt)}</p>
                    <Key value={key} name={`Licence key issued ${formatDate(issuedAt)}`} />
                  </div>
                ))}
              </div>
            )}
            <p className={'text-sm text-muted-foreground'}>
              Locally, store it with user secrets, from your project&apos;s directory (they are read in the Development
              environment). In CI and other environments, set the environment variable{' '}
              <code>{LICENCE_ENV_VARIABLE}</code>.
            </p>
            <Snippet value={licenceUserSecret} name={'Command that stores the licence key'} />
          </>
        ) : (
          <p className={'text-muted-foreground'}>
            Your licence is being issued and will appear here shortly. If it can&apos;t be issued we are alerted
            automatically; you can also email{' '}
            <a className={'text-link underline underline-offset-4'} href={'mailto:support@tenantry.dev'}>
              support@tenantry.dev
            </a>
            .
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function Key({ value, name }: Readonly<{ value: string; name: string }>) {
  return (
    <div className={'flex flex-col items-start gap-3'}>
      <CodeBlock value={value} name={name} className={'max-h-24 w-full break-all whitespace-normal'} />
      <CopyButton value={value} label={'Copy key'} />
    </div>
  );
}
