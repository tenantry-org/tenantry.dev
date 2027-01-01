import type { PricesState } from '@/hooks/use-paddle-prices';
import { CHECKOUT_PRICE_NOTE } from '@/lib/pro-price';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  prices: PricesState;
  /** Loads the visitor's own prices. */
  onLocalise: () => void;
  /** The price as Paddle holds it; null if it could not be read, and undefined while it is being read. */
  basePrice: string | null | undefined;
  priceId: string;
  priceSuffix: string;
  /** A yearly base price for each month. Left out once the price is localised: the checkout charges neither. */
  byMonth?: string;
}

/**
 * The base price, with a button that shows the visitor's own, which replaces it once Paddle.js has localised it. The
 * localised price is the checkout's total for the visitor's country, tax included, so it says so.
 */
export function PriceAmount({ prices, onLocalise, basePrice, priceId, priceSuffix, byMonth }: Props) {
  const localised = prices.status === 'ready';
  const amount = localised ? prices.prices[priceId] : basePrice;
  const unknown = !localised && !basePrice;

  return (
    <div className={'flex flex-col gap-1'}>
      {!unknown && (
        <div className={'text-5xl leading-[60px] font-bold tracking-tight'}>{amount?.replace(/\.00$/, '')}</div>
      )}
      {unknown && (basePrice === undefined || prices.status === 'loading') && <Skeleton className={'h-[60px] w-48'} />}
      {unknown && basePrice === null && prices.status !== 'loading' && (
        <div className={'flex h-[60px] items-center text-muted-foreground'}>The price could not be loaded.</div>
      )}
      <div className={'text-sm text-muted-foreground'}>
        {priceSuffix}
        {localised ? '. Includes any tax for your country.' : basePrice && `. ${CHECKOUT_PRICE_NOTE}`}
      </div>
      {!localised && basePrice && byMonth && (
        <div className={'text-sm text-muted-foreground'}>About {byMonth} a month, paid once a year.</div>
      )}
      {(prices.status === 'idle' || prices.status === 'loading') && (
        <Button
          type={'button'}
          variant={'link'}
          className={'h-auto w-fit p-0 text-sm text-link'}
          disabled={prices.status === 'loading'}
          onClick={onLocalise}
        >
          {prices.status === 'loading' ? 'Asking Paddle…' : 'Show the price in my currency'}
        </Button>
      )}
      {prices.status === 'failed' && basePrice && (
        <div role={'alert'} className={'text-sm text-muted-foreground'}>
          The price in your currency could not be loaded.
        </div>
      )}
    </div>
  );
}
