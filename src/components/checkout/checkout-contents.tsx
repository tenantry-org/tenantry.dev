// Derived from Paddle's paddle-nextjs-starter-kit (Apache-2.0) and modified: see NOTICE.
'use client';

import { PriceSection } from '@/components/checkout/price-section';
import type { CheckoutEventsData } from '@paddle/paddle-js/types/checkout/events';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { track } from '@vercel/analytics';
import { usePaddle } from '@/hooks/use-paddle';
import { V1_NOT_BEFORE } from '@/constants/dotnet-support';

interface Props {
  priceId: string;
  /** The signed-in buyer's email: the checkout is opened with it, and it cannot be changed there. */
  userEmail: string;
}

const LINK = 'text-link underline underline-offset-4';

export function CheckoutContents({ priceId, userEmail }: Props) {
  const [checkoutData, setCheckoutData] = useState<CheckoutEventsData | null>(null);

  const paddle = usePaddle(() => ({
    eventCallback: (event) => {
      if (event.data && event.name) {
        setCheckoutData(event.data);
      }
      // The purchase funnel in Vercel Analytics: which plan was opened, and which were paid for.
      if (event.name === 'checkout.loaded') track('Checkout opened', { priceId });
      if (event.name === 'checkout.completed') track('Checkout completed', { priceId });
    },
    checkout: {
      settings: {
        variant: 'one-page',
        displayMode: 'inline',
        theme: 'dark',
        allowLogout: false,
        frameTarget: 'paddle-checkout-frame',
        frameInitialHeight: 450,
        frameStyle: 'width: 100%; background-color: transparent; border: none',
        // No discount is offered, so the field for a discount code is hidden (it shows by default). Any discount would
        // still count only as what was charged (entitlement-policy.ts).
        showAddDiscounts: false,
        // Paddle needs an absolute URL; a relative one is rejected and the buyer is not redirected.
        successUrl: `${window.location.origin}/checkout/success`,
      },
    },
  }));

  // Opened once: a page shown again after navigating back keeps its checkout (Next.js keeps it in an Activity and
  // re-runs its effects), and a different price is a new CheckoutContents (keyed by price).
  const opened = useRef(false);
  useEffect(() => {
    if (paddle.status !== 'ready' || opened.current) return;
    opened.current = true;
    // One subscription per purchase: the offer has no seats, so there is no quantity to choose.
    paddle.paddle.Checkout.open({
      customer: { email: userEmail },
      items: [{ priceId: priceId, quantity: 1 }],
    });
  }, [paddle, priceId, userEmail]);

  return (
    <div className={'rounded-xl border border-border bg-card p-6 shadow-sm md:p-10'}>
      <div className={'flex flex-col gap-10 md:flex-row md:gap-16'}>
        <div className={'w-full md:w-[360px] md:shrink-0'}>
          <PriceSection checkoutData={checkoutData} />
          <p className={'mt-6 text-sm text-muted-foreground'}>
            Until 1.0, no earlier than {V1_NOT_BEFORE}, a minor release can change the API. Each release says how to
            update.
          </p>
          <p className={'mt-3 text-sm text-muted-foreground'}>
            Subscribing accepts the{' '}
            <Link className={LINK} href={'/legal/terms'}>
              Terms
            </Link>{' '}
            and the{' '}
            <Link className={LINK} href={'/legal/eula'}>
              Tenantry Pro EULA
            </Link>
            . You can ask for a full refund within 30 days of your first purchase (
            <Link className={LINK} href={'/legal/refunds'}>
              refund policy
            </Link>
            ).
          </p>
        </div>
        <div className={'min-w-0 flex-1'}>
          <h2 className={'mb-6 text-base font-semibold'}>Payment details</h2>
          {paddle.status === 'failed' && (
            <p className={'text-muted-foreground'}>The checkout could not be loaded. Refresh the page to try again.</p>
          )}
          <div className={'paddle-checkout-frame'} />
        </div>
      </div>
    </div>
  );
}
