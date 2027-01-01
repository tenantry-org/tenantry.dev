// Derived from Paddle's paddle-nextjs-starter-kit (Apache-2.0) and modified: see NOTICE.
import { CheckoutPriceAmount } from '@/components/checkout/checkout-price-amount';
import { CheckoutEventsData } from '@paddle/paddle-js/types/checkout/events';
import { formatMoney } from '@/lib/paddle/format-money';
import { Skeleton } from '@/components/ui/skeleton';
import { formatBillingCycle } from '@/lib/paddle/billing-cycle';

interface Props {
  checkoutData: CheckoutEventsData | null;
}

export function CheckoutPriceContainer({ checkoutData }: Props) {
  const recurringTotal = checkoutData?.recurring_totals?.total;
  const billingCycle = checkoutData?.items.find((item) => item.billing_cycle)?.billing_cycle;
  return (
    <>
      <div className={'text-base leading-[20px] font-semibold'}>Order summary</div>
      <CheckoutPriceAmount checkoutData={checkoutData} />
      {recurringTotal !== undefined ? (
        billingCycle && (
          <>
            <div className={'pt-4 text-base leading-[20px] font-medium text-muted-foreground'}>
              then {formatMoney(recurringTotal, checkoutData?.currency_code)} {formatBillingCycle(billingCycle)}
            </div>
            {/* No promise that the price stays: a change is notified before the renewal it applies to (terms). */}
            <p className={'pt-3 text-sm text-muted-foreground'}>
              Renews automatically {formatBillingCycle(billingCycle)} until you cancel, which you can do from your
              account at any time.
            </p>
          </>
        )
      ) : (
        <Skeleton className="mt-4 h-[20px] w-full" />
      )}
    </>
  );
}
