import { LegalPage } from '@/components/legal/legal-page';
import { LegalEntity } from '@/constants/legal-entity';

export const metadata = {
  title: 'End User Licence Agreement | Tenantry Pro',
  description:
    'What a Tenantry Pro licence allows: who may use it, which releases you keep when a subscription ends, and shipping it inside your applications.',
  alternates: { canonical: '/legal/eula' },
};

export default function EulaPage() {
  return (
    <LegalPage title="End User Licence Agreement (Tenantry Pro)" lastUpdated="2027-01-01">
      <p>
        This End User Licence Agreement (&quot;EULA&quot;) is between you (or the entity you represent) and{' '}
        {LegalEntity.name}, {LegalEntity.registration}, whose registered office is at {LegalEntity.address}, the
        licensor (&quot;Tenantry&quot;). It governs your use of the Tenantry Pro software packages (the
        &quot;Software&quot;). Tenantry Core is licensed separately under Apache 2.0 and is not covered by this EULA.
      </p>

      <h2>1. Licence grant</h2>
      <p>
        Subject to your compliance with this EULA, Tenantry grants you a non-exclusive licence, which you may transfer
        only as section 11 provides, to install and use the Software in any number of your own applications, in
        development, testing and production. Your employees, and contractors working for you, may use it on your behalf;
        one subscription covers all of them. If you are a company or another organisation, &quot;you&quot; includes the
        companies you control, for as long as you control them (your &quot;group companies&quot;). The licence covers:
      </p>
      <ul>
        <li>every release of the Software, while your subscription is active (section 2);</li>
        <li>the vested releases (section 2), perpetually, including after your subscription ends.</li>
      </ul>
      <p>
        If you build an application for a client, your licence covers your work on it, and section 4 covers the
        client&apos;s use of it. Whoever develops the application further with the Software, the client or another
        contractor, needs a licence of their own.
      </p>
      <p>It ends only as section 8 provides.</p>

      <h2 id="vesting">2. Subscriptions and vesting</h2>
      <p className="rounded-md border border-border bg-card p-4 text-sm">
        In short, and not part of this agreement: your paid months add up across all your subscriptions, gaps included.
        Once you have 12 paid months, the releases dated up to the end of the paid time you have served are vested, and
        that date moves on while you keep paying. Paying for a year vests at once the releases dated up to the end of
        that year, as long as you keep the whole payment. A patch release takes the date of its x.y.0 release. A refund,
        credit or chargeback takes away the time its money paid for, and any vesting that relied on it.
      </p>
      <p>
        Your subscription is active while any Tenantry Pro subscription you hold is in force, and for up to 30 days
        after a renewal payment first fails, while Paddle tries to collect it. It ends when it is cancelled or paused,
        or when those 30 days pass without the payment being collected. All dates and times in this section are in UTC.
      </p>
      <p>
        Vesting follows the money you keep: your paid months add up across all your billing periods, with or without
        gaps between them, and vest at 12, and money returned to you takes away the time it paid for. Each billing
        period of any of your Tenantry Pro subscriptions, at a monthly or yearly price Tenantry has offered at
        tenantry.dev, gives a paid period: the part of that billing period that the money kept from its payments pays
        for, counted from the start of the billing period. A payment on the same subscription and at the same billing
        interval whose period overlaps a billing period&apos;s, such as a prorated charge, adds no time: its money
        counts together with that billing period&apos;s payment. This does not apply to a payment for a whole billing
        period that charged at least half as much as the payment for the billing period it overlaps (a new purchase),
        which gives a billing period of its own, but it applies to anything charged within a billing period for which
        nothing was charged. A refund of a duplicate charge for a billing period you have already paid for is not money
        returned for that period. A billing period whose payments you keep in full gives the whole billing period, even
        if the subscription was cancelled or paused before the period ended. If part of the money has been returned to
        you, the paid period is the same share of the billing period as the share of the money you kept: if half of a
        month&apos;s payment is refunded, the paid period is the first half of that month. A billing period of which
        everything has been returned, or for which nothing was charged (a trial, or a period discounted to zero), gives
        no paid period. Amounts are compared before tax. A discount does not count as money returned, so a discounted
        payment that you keep gives the whole billing period.
      </p>
      <p>
        Money is returned to you by a refund, a credit or a chargeback once it has been approved. A correction of tax
        alone returns nothing. If a chargeback or a credit is reversed, the money it returned counts as kept again. Your
        paid periods, and everything that follows from them in this section, are always worked out from your payments as
        they stand: money returned after a vesting takes away the time it paid for and any vesting that relied on that
        time, and a reversal restores it.
      </p>
      <p>
        Your paid months count your paid periods, from all of your Tenantry Pro subscriptions, whether or not there are
        gaps between them. A monthly billing period of at least 27 days kept in full is one paid month and an annual
        billing period kept in full is twelve, whatever the number of days in them; a shorter monthly billing period
        counts for the share of a calendar month it covers. A paid period that is part of a billing period counts for
        the calendar months it covers from the start of the billing period: the first half of a monthly billing period
        is half a paid month. Time in which paid periods overlap, as when you change plan or hold two subscriptions,
        counts once, as the larger of the credits the paid periods give it, so a payment you keep never reduces your
        paid months. Your paid time (all your paid periods together) starts at the start of your first paid period. It
        vests when the paid months you have served, up to the present time, add up to 12 (&quot;12 paid months&quot;).
        Once it has vested, its vested-through date is the end of the paid time you have served: the latest time, up to
        the present, that one of your paid periods covers. The date moves on as further paid time is served, in the same
        subscription or a later one; between subscriptions it stays at the end of your last paid period; and it is never
        later than the present time. For example, if you pay for six months, have no subscription for two years and then
        pay for six more months, your paid time vests at the end of the twelfth monthly billing period, and your
        vested-through date is then that day, so the releases published during the two years are vested too. If half of
        the sixth month&apos;s payment had been refunded, that month would be half a paid month, and your paid time
        would vest halfway through a thirteenth monthly billing period, when half of its days have been served, if you
        kept paying.
      </p>
      <p>
        A full refund of your subscription&apos;s latest paid billing period, or a chargeback of any of its payments,
        cancels the subscription at once (refund policy, section 4). If a chargeback is reversed, the subscription stays
        cancelled. The paid time you have kept still counts if you subscribe again.
      </p>
      <p>
        When you pay a yearly price Tenantry has offered at tenantry.dev for an annual billing period (an &quot;annual
        term&quot;), Tenantry grants you at once, on condition that you keep the whole of the term&apos;s payments (the
        payment for the term, and any payment counted together with it, such as a prorated charge), that every release
        whose release date is on or before the end of the term is vested (the &quot;term&apos;s grant&quot;). From when
        you pay, the end of the term is a vested-through date, even if your subscription ends before the term does. Any
        refund, credit or chargeback of any of the term&apos;s payments withdraws the term&apos;s grant, at any time,
        including after the term has ended. The part of the term that the money kept pays for is still a paid period.
      </p>
      <p>
        Your vested-through date is the later of your paid time&apos;s vested-through date and the end of any annual
        term whose grant you hold. Your subscription ending, or a gap between subscriptions, does not reduce it; only
        money returned to you can, as set out above.
      </p>
      <p>
        Each release of the Software has a release date: the date Tenantry records for it when it is published on the
        package feed. A patch release takes the release date of the x.y.0 release of the minor version it patches (for
        example, 1.4.3 takes the date of 1.4.0), whenever it is published and whether or not it is a security fix. A
        release candidate (for example, 1.4.0-rc.1 or 1.4.3-rc.1) keeps its own release date. A release is vested if its
        release date is on or before your vested-through date.
      </p>

      <h2>3. The package feed and feed tokens</h2>
      <p>
        Tenantry delivers the Software through a private NuGet package feed that Tenantry runs (the &quot;package
        feed&quot;). While your subscription is active, the package feed serves you every release. After your
        subscription ends, it serves you the vested releases, and nothing if you have no vested-through date. It does
        not affect copies you have already downloaded: whether you may use those is set by section 1.
      </p>
      <p>
        You access the package feed with feed tokens, which you create and revoke on your Pro access page. They are
        credentials for your account. You may give them to your employees and contractors and use them in your own build
        systems, and you must keep them secret. Unlike your licence key, a feed token may not be included in an
        application you distribute.
      </p>
      <p>
        If Tenantry fully ceases commercial operations and the package feed goes offline permanently, you may request,
        by email to <a href="mailto:support@tenantry.dev">support@tenantry.dev</a>, copies of the packages of the vested
        releases, with a copy of the source code of those releases. You may change and build that source code to keep
        your applications working, under the terms this EULA sets for the releases themselves.
      </p>

      <h2>4. Distribution in your applications</h2>
      <p>
        You may distribute the Software in object-code form as an embedded part of your applications, to your customers
        and end users, including in applications they install or host themselves. They may use it only as part of your
        application, not on its own. Your licence key may be included in an application you distribute, as part of its
        configuration; your feed tokens may not (section 3).
      </p>

      <h2>5. Restrictions</h2>
      <ul>
        <li>
          Except as section 4 allows, you may not redistribute, sublicense, resell, or publish the Software or its
          source code.
        </li>
        <li>You may not remove or alter licensing, provenance, or copyright notices.</li>
        <li>You may not share your feed tokens with non-licensed parties.</li>
      </ul>

      <h2>6. Licence keys</h2>
      <p>
        Tenantry issues you a signed licence key, which the Software verifies offline when your application starts: it
        does not start without a valid key. The key does not expire, and you keep it after your subscription ends.
        Tenantry may issue you a replacement, for example when the key it signs them with must be replaced, and a
        release published after that may need the replacement. Releases that accept your earlier key go on accepting it.
        Ending your subscription, a refund or a chargeback does not revoke it. It identifies you as a licensee. It does
        not decide which releases you may use: this EULA does. Your application keeps starting with the key after your
        subscription ends, whether or not the release it uses is still licensed to you (section 8).
      </p>

      <h2>7. Ownership</h2>
      <p>
        The Software is licensed, not sold. Tenantry retains all intellectual-property rights in the Software. You
        retain all rights in your own applications.
      </p>

      <h2>8. Term and termination</h2>
      <p>
        When your subscription ends, your licence to releases that are not vested ends with it, including the copies you
        have already downloaded. Your licence to the vested releases continues. If you have no vested-through date, your
        licence to every release ends. Your licence key keeps working in either case; that does not extend your licence
        (section 6).
      </p>
      <p id="wind-down">
        If your subscription ends while an application of yours is in production with a release that is not vested, you
        may keep that application in production with that release for as many days as the paid time you have served
        covers, and for no more than 90 days, counted from the end of the subscription, so that you can replace the
        Software or subscribe again (the &quot;wind-down&quot;). In the wind-down you may correct and redeploy that
        application. You may not use the Software in another application, and the package feed does not serve you the
        release. You have one wind-down, whatever the number of your subscriptions and accounts. You have none if the
        payment for the subscription&apos;s latest billing period has been returned to you in full, or if your licence
        ends because you breached this EULA.
      </p>
      <p>
        Your licence also ends if you materially breach this EULA and do not remedy the breach within 30 days of
        Tenantry&apos;s written notice. When your licence to a release ends, you must stop using that release and remove
        it from your applications; copies already distributed under section 4 before it ended may remain with your
        customers.
      </p>

      <h2>9. Warranty and liability</h2>
      <p>
        The Software is provided &quot;as is&quot; without warranty. To the maximum extent permitted by law, Tenantry is
        not liable for indirect or consequential damages arising from use of the Software.
      </p>
      <p>
        Tenantry&apos;s total liability for everything arising from this EULA, the Software and the Terms of Service,
        whatever its cause, is limited to what you paid for Tenantry Pro in the 12 months before the event that gave
        rise to it or, if you paid nothing in them, in the latest 12 months in which you did.
      </p>
      <p>
        Nothing in this EULA limits or excludes liability that the law does not allow to be limited or excluded, such as
        liability for death or personal injury caused by negligence, or for fraud. If you are a consumer, nothing in
        this EULA affects your statutory rights, such as those you have when digital content is faulty or not as
        described.
      </p>

      <h2>10. Releases before 1.0</h2>
      <p>
        The Software is released as 0.x versions until version 1.0, which Tenantry will not release before 10 May 2027.
        Until then, a minor release (0.9 after 0.8, for example) can change or remove public APIs. Features described as
        planned or on a roadmap are not part of the Software licensed to you until they are released.
      </p>

      <h2>11. General</h2>
      <p>
        This EULA is governed by the laws of England and Wales, excluding its conflict-of-law rules, and the courts of
        England and Wales have exclusive jurisdiction over disputes about it. If you are a consumer, you keep the
        protection of the laws of the country you live in that an agreement cannot take away, and you may bring a claim
        in its courts.
      </p>
      <p>Where this EULA and Tenantry&apos;s Terms of Service differ about the Software, this EULA applies.</p>
      <p>
        You may transfer your licence only as a whole, to someone who takes over the business that uses the Software, by
        telling <a href="mailto:legal@tenantry.dev">legal@tenantry.dev</a>. Your paid time and vested releases go with
        it. Tenantry may transfer this EULA to a company that takes over Tenantry Pro and is bound by it.
      </p>

      <h2>12. Contact</h2>
      <p>
        Licensing enquiries: <a href="mailto:legal@tenantry.dev">legal@tenantry.dev</a>.
      </p>
    </LegalPage>
  );
}
