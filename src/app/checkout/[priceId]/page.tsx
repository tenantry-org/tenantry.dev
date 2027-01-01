import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import { SimpleHeader } from '@/components/shared/simple-header';
import { AlreadySubscribed } from '@/components/checkout/already-subscribed';
import { CheckoutContents } from '@/components/checkout/checkout-contents';
import { Skeleton } from '@/components/ui/skeleton';
import { getCurrentSubscription } from '@/server/billing/pro-pages';
import { getCurrentUser } from '@/server/db/current-user';
import { isOfferPrice, ProOffer } from '@/constants/pro-offer';
import { publicConfig } from '@/lib/public-config';

export const metadata = { title: 'Subscribe to Pro | Tenantry' };

interface Props {
  params: Promise<{ priceId: string }>;
}

// The page sells what the pricing section offers, so it reads the same compiled public configuration. Its shell
// prerenders during the build, where the server's configuration is not read.
export default function CheckoutPage({ params }: Props) {
  if (!publicConfig().checkoutEnabled) notFound();

  return (
    <div className={'min-h-screen bg-surface'}>
      <SimpleHeader backHref={'/#pricing'} backLabel={'Back to pricing'} />
      <main id={'main'} className={'mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-16'}>
        <Suspense fallback={<Skeleton className={'h-[600px] w-full rounded-xl'} />}>
          <Checkout params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Checkout({ params }: Props) {
  const { priceId } = await params;
  // Only the Pro offer's prices are for sale; any other price would take a payment that entitles nothing.
  if (!isOfferPrice(priceId)) notFound();

  // Buyers sign in first, so the subscription is theirs from the start: the checkout uses their account's email,
  // which is what purchases are matched by, and the success page can send them straight to create a feed token.
  // Auth out of reach reads as signed out, rather than failing the page.
  const user = await getCurrentUser().catch(() => null);
  if (!user?.email) redirect(`/signup?next=${encodeURIComponent(`/checkout/${priceId}`)}`);

  // If it cannot be read, the sale goes ahead: a second subscription is alerted on and refunded (apply-paddle-event.ts).
  const subscription = await getCurrentSubscription().catch((error: unknown) => {
    console.error('Checkout: could not read whether the buyer already subscribes:', error);
    return null;
  });
  if (subscription === 'renewing') return <AlreadySubscribed />;

  return (
    <>
      <h1 className={'mb-6 text-2xl font-bold tracking-tight'}>Subscribe to {ProOffer.name}</h1>
      {subscription === 'ending' && (
        <p className={'mb-6 rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground'}>
          Your current subscription is set to end, and is paid for until then. A new one is charged from today; to keep
          the one you have instead, email{' '}
          <a className={'text-link underline underline-offset-4'} href={'mailto:support@tenantry.dev'}>
            support@tenantry.dev
          </a>
          .
        </p>
      )}
      {/* Keyed by price, so another price gets a checkout of its own. */}
      <CheckoutContents key={priceId} priceId={priceId} userEmail={user.email} />
    </>
  );
}
