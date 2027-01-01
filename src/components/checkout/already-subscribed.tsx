import Link from 'next/link';
import { Button } from '@/components/ui/button';

/** Shown instead of the checkout to a customer whose Pro subscription renews: a second one would charge them twice. */
export function AlreadySubscribed() {
  return (
    <section className={'rounded-xl border border-border bg-card p-6 shadow-sm md:p-10'}>
      <h1 className={'text-2xl font-semibold'}>You already have Tenantry Pro</h1>
      <p className={'mt-4 max-w-prose text-muted-foreground'}>
        One subscription covers your whole team, so a second would charge you twice for the same thing. You can move
        from monthly to yearly billing at any time, and from yearly to monthly when the year you have paid for ends.
        Email{' '}
        <a className={'text-link underline underline-offset-4'} href={'mailto:support@tenantry.dev'}>
          support@tenantry.dev
        </a>
        .
      </p>
      <Button asChild className={'mt-6'}>
        <Link href={'/dashboard/pro/billing'}>Go to billing</Link>
      </Button>
    </section>
  );
}
