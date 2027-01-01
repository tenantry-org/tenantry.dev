import { LegalPage } from '@/components/legal/legal-page';

export const metadata = {
  title: 'Refund Policy | Tenantry',
  description:
    'When a Tenantry Pro payment is refunded, how to ask for a refund, and what a refund does to your access and the releases you keep.',
  alternates: { canonical: '/legal/refunds' },
};

export default function RefundsPage() {
  return (
    <LegalPage title="Refund Policy" lastUpdated="2027-01-01">
      <p>
        Tenantry Pro is sold through our merchant of record, Paddle.com. Refunds are handled in accordance with this
        policy and Paddle&apos;s buyer terms.
      </p>

      <h2>1. 30-day refund on your first purchase</h2>
      <p>
        Your first 30 days are for trying Tenantry Pro. If it is not for you, ask for a full refund within 30 days of
        your first purchase. We return everything you paid in those 30 days, a renewal included, and the subscription
        and your licence end at once: stop using Tenantry Pro and remove it from your applications.
      </p>
      <p>
        This is offered once to each customer, for their first Tenantry Pro subscription. A customer is you and your
        group companies (EULA, section 1) together, whatever account or email address you subscribe with. We may refuse
        it to a customer who has had it before.
      </p>
      <p>After those 30 days, and for any later subscription, payments are generally non-refundable.</p>

      <h2>2. Renewals</h2>
      <p>
        Subscriptions renew automatically. To avoid a renewal charge, cancel before your renewal date from your account
        dashboard. Renewal charges are generally non-refundable, but contact us if you were charged in error.
      </p>

      <h2>3. How to request a refund</h2>
      <p>
        Email <a href="mailto:support@tenantry.dev">support@tenantry.dev</a> with your purchase email and order
        reference. Approved refunds are issued to the original payment method by Paddle.
      </p>

      <h2>4. Effect on access and vesting</h2>
      <p>
        A refund, credit or chargeback takes away the paid time its money paid for, and any vesting that relied on it,
        as the <a href="/legal/eula#vesting">EULA, section 2</a>, sets out. Any refund of an annual term withdraws the
        term&apos;s grant.
      </p>
      <p>
        A full refund of your subscription&apos;s latest paid billing period, or a chargeback of any of its payments,
        cancels the subscription at once, and it stays cancelled if the chargeback is reversed; the paid time you have
        kept still counts if you subscribe again. A refund of part of it, a credit or a full refund of an earlier
        billing period does not cancel it.
      </p>

      <h2>5. If you are a consumer</h2>
      <p>
        If you buy for purposes outside your trade, business or profession, the law may give you rights this policy does
        not mention, such as a right to cancel within 14 days of buying or of some renewals. This policy adds to those
        rights and takes none of them away. Ask as section 3 says, or withdraw with Paddle, which sells you the
        subscription, through the &quot;Manage subscription&quot; link in its confirmation email or at{' '}
        <a href="https://paddle.net">paddle.net</a>. We apply whichever is better for you.
      </p>
    </LegalPage>
  );
}
