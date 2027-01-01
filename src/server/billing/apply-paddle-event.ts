import 'server-only';
import { CustomerCreatedEvent, CustomerUpdatedEvent, EventEntity, EventName } from '@paddle/paddle-node-sdk';
import { syncCustomer } from '@/server/billing/customer-access';
import { latestBillingPeriods, NOTHING_KEPT } from '@/server/billing/entitlement-policy';
import { adjustmentAmount, isAnnualTerm } from '@/server/billing/paddle-assumptions';
import type { PaddleTransaction } from '@/server/integrations/paddle/list-transactions';
import type { PaddleAdjustment } from '@/server/integrations/paddle/list-adjustments';
import type { PaddleSubscription } from '@/server/integrations/paddle/get-subscription';
import { subscriptionEndedAt } from '@/server/billing/paddle-assumptions';
import type { AdjustmentToActOn, Entitlement } from '@/server/db/billing-store';
import { normaliseEmail } from '@/server/db/customer-email';
import { type BillingDeps, defaultBillingDeps, offeredPriceIds } from '@/server/billing/deps';

/**
 * Applies one Paddle notification. Called by the job worker, one customer's jobs at a time and oldest first; a
 * subscription or customer event older than the last one applied to its subscription or customer changes nothing.
 * Throwing makes the worker retry the event later.
 */
export async function applyPaddleEvent(eventData: EventEntity, deps: BillingDeps = defaultBillingDeps): Promise<void> {
  switch (eventData.eventType) {
    case EventName.SubscriptionCreated:
    case EventName.SubscriptionUpdated:
    case EventName.SubscriptionActivated:
    case EventName.SubscriptionCanceled:
    case EventName.SubscriptionPastDue:
    case EventName.SubscriptionPaused:
    case EventName.SubscriptionResumed:
    case EventName.SubscriptionTrialing:
      await handleSubscription(eventData.data as unknown as PaddleSubscription, eventData.occurredAt, deps);
      if (eventData.eventType === EventName.SubscriptionCreated) {
        await alertSecondSubscription(eventData.data as unknown as PaddleSubscription, deps);
      }
      break;
    case EventName.CustomerCreated:
    case EventName.CustomerUpdated:
      await handleCustomer(eventData, deps);
      break;
    case EventName.AdjustmentCreated:
    case EventName.AdjustmentUpdated:
      await handleAdjustment(eventData.data as unknown as PaddleAdjustment, eventData.occurredAt, deps);
      break;
    // The only transaction event that records anything: a payment is final once its transaction is completed. The
    // others (created, ready, billed, paid, past_due, payment_failed, canceled, revised, updated) come before that or
    // change nothing the entitlement rules read.
    case EventName.TransactionCompleted:
      await handleTransactionCompleted(eventData.data as unknown as PaddleTransaction, eventData.occurredAt, deps);
      break;
  }
}

// Records the subscription as its event describes it, then brings the customer in line (syncCustomer): their access
// follows all their subscriptions, and a subscription that ends ends its paid period. Changes nothing if a newer event
// for this subscription has already been applied (Paddle does not guarantee delivery order). A customer not recorded yet
// is read from Paddle first (ensureCustomer).
async function handleSubscription(data: PaddleSubscription, occurredAt: string, deps: BillingDeps) {
  const applied = await recordSubscription(data, occurredAt, deps);

  if (!applied) {
    console.info(`Paddle webhook: ignoring a ${data.status} event for ${data.id} older than the last one applied.`);
    return;
  }

  // A subscription to another product is recorded but entitles to nothing (entitlement-policy.ts: accessFor).
  if (data.items[0]?.price?.productId !== deps.config.paddle.proProductId) {
    console.warn(
      `Paddle webhook: subscription ${data.id} is not for the Tenantry Pro product (PADDLE_PRO_PRODUCT_ID); ` +
        'it entitles to nothing.',
    );
  }

  await syncCustomer(data.customerId, deps);
}

const RUNNING = ['active', 'trialing', 'past_due'];

// The checkout offers no second subscription to a customer it recognises (checkout/[priceId]/page.tsx), but another
// email or browser tab gets past it, and the customer then pays twice for what one subscription gives them.
async function alertSecondSubscription(data: PaddleSubscription, deps: BillingDeps) {
  const running = (await deps.store.listSubscriptions(data.customerId))
    .filter((subscription) => subscription.productId === deps.config.paddle.proProductId)
    .filter((subscription) => RUNNING.includes(subscription.status))
    .map((subscription) => subscription.subscriptionId);
  if (running.length < 2 || !running.includes(data.id) || (await deps.store.isTestCustomer(data.customerId))) return;

  await deps.alertOperator(
    `Customer ${data.customerId} has ${running.length} Pro subscriptions`,
    `Subscription ${data.id} started for Paddle customer ${data.customerId}, who already has another running one ` +
      `(${running.join(', ')}). One covers their whole team, so unless they are changing plan, and the other is set to ` +
      'end, ask them which to keep, then cancel and refund the other in Paddle.',
  );
}

/**
 * Records a subscription as one of its events, or Paddle's API, describes it as of `occurredAt`, unless a newer event
 * for it has been recorded (record_subscription_event), and returns whether it was. The webhook records each
 * subscription event this way, and reconcile each running Pro subscription as Paddle holds it now.
 */
export async function recordSubscription(
  data: PaddleSubscription,
  occurredAt: string,
  deps: BillingDeps = defaultBillingDeps,
): Promise<boolean> {
  await ensureCustomer(data.customerId, deps);

  return deps.store.recordSubscriptionEvent({
    subscriptionId: data.id,
    customerId: data.customerId,
    status: data.status,
    priceId: data.items[0]?.price?.id ?? '',
    productId: data.items[0]?.price?.productId ?? '',
    scheduledChangeAt: data.scheduledChange?.effectiveAt ?? null,
    scheduledChangeAction: data.scheduledChange?.action ?? null,
    currentPeriodEndsAt: data.currentBillingPeriod?.endsAt ?? null,
    endedAt: subscriptionEndedAt(data),
    occurredAt,
  });
}

/**
 * A completed transaction: recorded in the payment ledger if it pays a billing period of a Pro subscription
 * (recordCompletedTransaction), then the customer is brought in line (syncCustomer).
 */
async function handleTransactionCompleted(data: PaddleTransaction, occurredAt: string, deps: BillingDeps) {
  if (!(await recordCompletedTransaction(data, occurredAt, deps))) return;
  await syncCustomer(data.customerId!, deps);
}

/**
 * Records a completed transaction in the payment ledger if it pays a billing period of a Pro subscription (it has a
 * customer, a subscription, a billing period, and a recurring Pro price), whatever its origin, and returns whether it
 * does. Anything else (a one-time charge, another product) is ignored. A payment at a Pro price other than the two
 * offered is recorded but counts for nothing (entitlement-policy.ts), and the operator is told. A change between monthly
 * and annual billing lists the old price too, with a negative quantity for what it credits, so the price paid is the
 * one with a positive quantity (paidItem). Recording is idempotent on the transaction id.
 * The webhook records each transaction.completed this way, and reconcile any completed transaction Paddle lists that
 * the ledger is missing (reconcile-customer.ts).
 */
export async function recordCompletedTransaction(
  data: PaddleTransaction,
  occurredAt: string,
  deps: BillingDeps = defaultBillingDeps,
): Promise<boolean> {
  const proItems = data.items.filter((item) => item.price?.productId === deps.config.paddle.proProductId);
  const price = paidItem(proItems)?.price;
  const totals = data.details?.totals;

  if (!data.customerId || !data.subscriptionId || !data.billingPeriod || !price?.billingCycle || !totals) {
    console.info(
      `Paddle: transaction ${data.id} (${data.origin}) pays no billing period of a Tenantry Pro subscription; ` +
        'not recorded.',
    );
    return false;
  }

  await ensureCustomer(data.customerId, deps);
  await deps.store.recordPayment({
    transactionId: data.id,
    customerId: data.customerId,
    subscriptionId: data.subscriptionId,
    origin: data.origin,
    priceId: price.id,
    billingInterval: price.billingCycle.interval,
    billingFrequency: price.billingCycle.frequency,
    periodStartsAt: data.billingPeriod.startsAt,
    periodEndsAt: data.billingPeriod.endsAt,
    subtotal: amount(totals.subtotal),
    discount: amount(totals.discount),
    total: amount(totals.total),
    tax: amount(totals.tax),
    currencyCode: totals.currencyCode,
    occurredAt,
  });

  if (proItems.filter((item) => item.quantity > 0).length > 1) {
    await deps.alertOperator(
      `Pro payment for more than one price, for customer ${data.customerId}`,
      `Transaction ${data.id} (${data.origin}) on subscription ${data.subscriptionId} charges for more than one Pro ` +
        `price. It is recorded as a payment for ${price.id}, the one billed for longest. Check in Paddle what was ` +
        'sold, and correct the subscription.',
    );
  }

  // An annual subscription moves to monthly only once its paid year ends (docs/configuration.md): before that, Paddle
  // credits what is left of the year, with no adjustment, so nothing takes the year's vesting back.
  if (!isAnnual(price) && proItems.some((item) => item.quantity < 0 && isAnnual(item.price))) {
    await deps.alertOperator(
      `Annual term credited by a plan change, for customer ${data.customerId}`,
      `Transaction ${data.id} on subscription ${data.subscriptionId} moved it from annual to monthly billing before ` +
        'its paid year ended, and credited the rest of the year. Paddle records no adjustment for that, so the annual ' +
        'term still vests its releases in full. A change to monthly is made only when the paid year ends: agree with ' +
        'the customer what they keep, and correct the grant by hand if it should be less.',
    );
  }

  if (!(await offeredPriceIds(deps)).includes(price.id)) {
    await deps.alertOperator(
      `Pro payment at a price not offered, for customer ${data.customerId}`,
      `Transaction ${data.id} (${data.origin}) on subscription ${data.subscriptionId} paid price ${price.id}, which ` +
        'Pro has never been offered at (offered_prices: every PADDLE_PRICE_MONTHLY and _YEARLY the site has been ' +
        'configured with). It is recorded but counts for nothing towards vesting and grants no annual term. Check how ' +
        'the price was sold; if it is a Pro offer price, add it to offered_prices and reconcile the customer.',
    );
  }

  return true;
}

type TransactionItem = PaddleTransaction['items'][number];

// The item a transaction charges for: of the items billed again each period with a positive quantity, the one billed for
// longest. There is more than one only if a subscription was sold two Pro prices, which the operator is told of.
function paidItem(items: TransactionItem[]): TransactionItem | undefined {
  const months = ({ price }: TransactionItem) =>
    price!.billingCycle!.frequency * (price!.billingCycle!.interval === 'year' ? 12 : 1);
  return items
    .filter((item) => item.quantity > 0 && item.price?.billingCycle)
    .reduce<TransactionItem | undefined>((a, b) => (a && months(a) >= months(b) ? a : b), undefined);
}

function isAnnual(price: TransactionItem['price']): boolean {
  return !!price?.billingCycle && isAnnualTerm(price.billingCycle.interval, price.billingCycle.frequency);
}

/**
 * Records the customer from Paddle's API if no event has recorded them yet, as of when Paddle last changed them, so a
 * later customer event still applies. Without it, a purchase whose customer.created never arrives (the notification
 * destination does not send customer events, or was added after the customer) fails for good. Throws if Paddle cannot be
 * asked, so the worker retries.
 */
async function ensureCustomer(customerId: string, deps: BillingDeps): Promise<void> {
  if ((await deps.store.getCustomerEmail(customerId)) !== null) return;

  const customer = await deps.getCustomer(customerId);
  await deps.store.recordCustomerEvent({
    customerId: customer.id,
    email: normaliseEmail(customer.email),
    occurredAt: customer.updatedAt,
  });
  console.info(`Paddle: customer ${customerId} was recorded from the API, as no event had.`);
}

// Paddle's amounts are strings of whole numbers in the currency's lowest unit.
function amount(value: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Paddle amount ${JSON.stringify(value)} is not a whole number`);
  return parsed;
}

/**
 * Refunds, credits and chargebacks (Paddle adjustments). Each is recorded in the payment ledger, the customer brought
 * in line (syncCustomer), and then the customer's adjustments not yet acted on are acted on (actOnRecordedAdjustments).
 * Throwing (Paddle unavailable) makes the worker retry; recording the adjustment again changes nothing, and one already
 * acted on in its recorded status, by an earlier attempt or by reconcile, is not acted on again.
 */
async function handleAdjustment(data: PaddleAdjustment, occurredAt: string, deps: BillingDeps) {
  await ensureCustomer(data.customerId, deps);
  await recordAdjustment(data, occurredAt, deps);
  const { entitlement } = await syncCustomer(data.customerId, deps);
  await actOnRecordedAdjustments(data.customerId, entitlement, deps);
}

/**
 * Acts on each of the customer's recorded adjustments not yet acted on in its recorded status
 * (applyAdjustmentConsequences), and marks it acted on once that succeeds. An event that changes an adjustment's status
 * makes it due again (record_payment_adjustment). The webhook runs it after each adjustment event, and reconcile after
 * recovering adjustments, each once the customer is in line (`entitlement` is syncCustomer's). So each status of an
 * adjustment is acted on once, by whichever runs first, and a job that throws before an adjustment is marked acts on it
 * when it is retried.
 */
export async function actOnRecordedAdjustments(
  customerId: string,
  entitlement: Entitlement,
  deps: BillingDeps = defaultBillingDeps,
): Promise<void> {
  for (const adjustment of await deps.store.listAdjustmentsToActOn(customerId)) {
    await applyAdjustmentConsequences(adjustment, entitlement, deps);
    await deps.store.markAdjustmentActedOn(adjustment.adjustmentId, adjustment.status);
  }
}

/**
 * What follows a recorded adjustment beyond the entitlement: what an adjustment does to a payment, and so to the paid
 * time and any annual grant, is decided when the customer is brought in line (syncCustomer, entitlement-policy.ts),
 * whose result is `entitlement`. Paddle does not cancel a subscription whose payment is refunded, so an approved
 * chargeback of any payment, or an approved refund that leaves nothing kept of the subscription's latest paid billing
 * period, cancels it at once: the subscription.canceled event that follows ends access as any cancellation does. Such a
 * refund may be of type `partial`: that is Paddle's default, and a refund of everything can be entered as amounts, in
 * one step or several. A full refund of an earlier paid billing period (a goodwill refund), or of one payment of the latest while
 * money is still kept from it (a prorated top-up, or one of two charges for the period), cancels nothing (the period
 * counts only for the money kept) and tells the operator. Every chargeback cancels, so charging back each month once
 * the next has renewed cannot keep access going. Any other partial refund, and a chargeback warning (which can still be
 * reversed), change no access but tell the operator. Credits and reversals change no access. Running it again cancels
 * nothing more: a cancelled subscription is not cancelled again (cancelSubscriptionNow).
 */
async function applyAdjustmentConsequences(data: AdjustmentToActOn, entitlement: Entitlement, deps: BillingDeps) {
  if (entitlement.ambiguousReversals.includes(data.adjustmentId)) {
    await deps.alertOperator(
      `Paddle reversal to check for customer ${data.customerId}`,
      `Adjustment ${data.adjustmentId} (${data.action}) on transaction ${data.transactionId} could be a second ` +
        'record of a reversal already recorded, or the reversal of another adjustment of the same kind still in ' +
        'force: Paddle does not say which (paddle-assumptions.ts, assumption 8). It is counted as the first, ' +
        'restoring nothing. If it reverses another, the customer is owed that time: add an operator grant once you ' +
        "have checked Paddle's records.",
    );
  }

  const latest =
    data.status === 'approved' && data.action === 'refund' && data.subscriptionId
      ? await latestPaidPeriods(data.customerId, data.subscriptionId, deps)
      : [];
  // Whether it is a refund of the latest paid billing period that leaves nothing of it. A correction of tax returns
  // nothing (amount 0), and one whose amount is not known is judged by its type alone.
  const returnsLatest =
    data.amount !== 0 &&
    latest.some((period) => period.transactionIds.includes(data.transactionId)) &&
    latest.every((period) => period.keptShare <= NOTHING_KEPT);

  const endsAccess =
    data.status === 'approved' &&
    ((data.action === 'refund' && (data.type === 'full' || returnsLatest)) || data.action === 'chargeback');

  if (!endsAccess) {
    if (data.status === 'approved' && ['refund', 'chargeback_warning'].includes(data.action)) {
      await deps.alertOperator(
        `Paddle ${data.action.replace('_', ' ')} for customer ${data.customerId}`,
        `Adjustment ${data.adjustmentId} (${data.type} ${data.action}) on transaction ${data.transactionId}` +
          `${data.subscriptionId ? `, subscription ${data.subscriptionId}` : ''}. Access is unchanged; ` +
          'cancel the subscription in Paddle if it should end.',
      );
    }
    return;
  }

  if (!data.subscriptionId) {
    await deps.alertOperator(
      `Paddle ${data.action} without a subscription for customer ${data.customerId}`,
      `Adjustment ${data.adjustmentId} on transaction ${data.transactionId} names no subscription, so no access ` +
        'was changed.',
    );
    return;
  }

  if (data.action === 'refund') {
    if (!latest.some((period) => period.transactionIds.includes(data.transactionId))) {
      await deps.alertOperator(
        `Paddle ${data.action} of an earlier paid billing period for customer ${data.customerId}`,
        `Adjustment ${data.adjustmentId} (${data.type} ${data.action}) on transaction ${data.transactionId}, which ` +
          `is not the latest paid billing period recorded for subscription ${data.subscriptionId}, so the ` +
          'subscription was not cancelled: the period counts only for the money kept. Cancel the subscription in ' +
          'Paddle if it should end.',
      );
      return;
    }
    if (latest.some((period) => period.keptShare > NOTHING_KEPT)) {
      await deps.alertOperator(
        `Paddle ${data.action} of part of the latest paid billing period for customer ${data.customerId}`,
        `Adjustment ${data.adjustmentId} (${data.type} ${data.action}) on transaction ${data.transactionId} leaves ` +
          `money kept from the latest paid billing period of subscription ${data.subscriptionId}, so the ` +
          'subscription was not cancelled: the period counts only for the money kept. Cancel the subscription in ' +
          'Paddle if it should end.',
      );
      return;
    }
  }

  if (await deps.cancelSubscriptionNow(data.subscriptionId)) {
    await deps.alertOperator(
      `Subscription ${data.subscriptionId} cancelled after a ${data.action}`,
      `Adjustment ${data.adjustmentId} (${data.type} ${data.action}) on transaction ${data.transactionId} for ` +
        `customer ${data.customerId}. The subscription was cancelled immediately; its access ends when Paddle ` +
        'confirms.',
    );
  }
}

// The subscription's latest paid billing periods as recorded (latestBillingPeriods): a refund cancels it only if
// it is of one of them and leaves nothing kept of them. A full refund of an earlier one (a goodwill refund) does not
// end the subscription; nor does one of a transaction not recorded. A transaction that charged nothing (a trial, a
// free plan change) holds no such period. Whether its price is offered has no bearing on whether the money for it was
// returned, so every payment's price counts here.
async function latestPaidPeriods(customerId: string, subscriptionId: string, deps: BillingDeps) {
  const [payments, adjustments] = await Promise.all([
    deps.store.listPayments(customerId),
    deps.store.listPaymentAdjustments(customerId),
  ]);
  return latestBillingPeriods(
    { payments, adjustments, offerPriceIds: payments.map((payment) => payment.priceId) },
    subscriptionId,
  );
}

// Records the customer's email unless a newer customer event has already been applied: the email decides
// which account owns the customer, so a delayed event must not restore an older one.
async function handleCustomer(eventData: CustomerCreatedEvent | CustomerUpdatedEvent, deps: BillingDeps) {
  const applied = await deps.store.recordCustomerEvent({
    customerId: eventData.data.id,
    // Stored normalised, as the database also enforces, so it matches the buyer's account in any case.
    email: normaliseEmail(eventData.data.email),
    occurredAt: eventData.occurredAt,
  });

  if (!applied) {
    console.info(`Paddle webhook: ignoring a customer event for ${eventData.data.id} older than the last one applied.`);
  }
}

/**
 * Records an adjustment in the payment ledger as one of its events describes it, unless a newer event for it has been
 * recorded (record_payment_adjustment). The webhook records each adjustment.created and adjustment.updated this way,
 * and reconcile any adjustment Paddle lists that the ledger is missing or holds in an older state.
 */
export async function recordAdjustment(
  data: PaddleAdjustment,
  occurredAt: string,
  deps: BillingDeps = defaultBillingDeps,
): Promise<boolean> {
  return deps.store.recordPaymentAdjustment({
    adjustmentId: data.id,
    transactionId: data.transactionId,
    customerId: data.customerId,
    subscriptionId: data.subscriptionId,
    action: data.action,
    type: data.type,
    itemTypes: data.items.map((item) => item.type),
    status: data.status,
    // What it returns before tax (paddle-assumptions.ts: adjustmentAmount).
    amount: adjustmentAmount(data.totals),
    currencyCode: data.totals?.currencyCode ?? data.currencyCode ?? null,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    occurredAt,
  });
}
