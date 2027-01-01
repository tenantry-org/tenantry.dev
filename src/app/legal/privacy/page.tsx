import { LegalPage } from '@/components/legal/legal-page';
import { LegalEntity } from '@/constants/legal-entity';

export const metadata = {
  title: 'Privacy Policy | Tenantry',
  description:
    'What personal data Tenantry collects, why, who processes it, how long it is kept and how to ask for it, correct it or have it deleted.',
  alternates: { canonical: '/legal/privacy' },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" lastUpdated="2027-01-01">
      <p>
        This Privacy Policy explains how {LegalEntity.name} (&quot;Tenantry&quot;, &quot;we&quot;) collects, uses, and
        protects personal data when you use our website and Services.
      </p>

      <h2>1. Data we collect</h2>
      <dl className={'flex flex-col gap-4 [&_dd]:mt-1 [&_dt]:font-semibold [&_dt]:text-foreground'}>
        <div>
          <dt>Account data</dt>
          <dd>
            Your email address and authentication identifiers (via Supabase Auth). For each time you sign in: the time,
            your IP address and your browser&apos;s user agent, kept with the session.
          </dd>
        </div>
        <div>
          <dt>GitHub identity</dt>
          <dd>
            When you sign in with GitHub, what GitHub passes to Supabase Auth: your account&apos;s number, username and
            email address, and the name and picture address on your profile. We use them only to sign you in.
          </dd>
        </div>
        <div>
          <dt>Billing data</dt>
          <dd>
            Processed by Paddle.com as merchant of record. We receive subscription status, customer identifiers and, for
            each Tenantry Pro payment, its billing period, amounts, currency and any refunds, credits or chargebacks. We
            do not keep payment-card or PayPal details: we remove them from Paddle&apos;s notifications before storing
            them. We keep each notification, which can include your name and email address, for 30 days after we act on
            it, or until we have dealt with one we could not act on.
          </dd>
        </div>
        <div>
          <dt>Entitlement records</dt>
          <dd>
            Subscription status, the licence keys issued to your account, and the vesting worked out from your payments
            (your paid time and each annual term, and the date each vests through). For each feed token: the name you
            give it, its first few characters, when it was created and revoked, and when it was last used, recorded at
            most once an hour. We store a hash of each feed token, not the token itself. For each package download: the
            feed token, the package and version, the time, and your network rather than your IP address (its first three
            numbers for IPv4, its first three groups for IPv6), kept for 90 days to spot a token that is shared or
            misused.
          </dd>
        </div>
        <div>
          <dt>Usage and performance data</dt>
          <dd>
            Pages visited, referring site, country, browser, device type and page-load measurements, collected by Vercel
            Web Analytics and Speed Insights without cookies and without identifying you (see section 4). They include
            which of our links and buttons are used, such as the plan chosen, and whether a sign-up or a checkout was
            completed, without your account, email address or anything else that says who you are.
          </dd>
        </div>
      </dl>

      <h2>2. How we use data, and our lawful basis</h2>
      <ul>
        <li>
          To provide the Services (your account, package-feed access and licence keys), to manage your subscription, and
          to send service emails: when your access starts and when it ends, when a feed token is created on your
          account, and when releases become vested or your vested releases change. Paddle sends receipts and invoices.
          We need this to perform our contract with you. Where your employer is the customer, we do it in our legitimate
          interest in serving them.
        </li>
        <li>
          To answer support requests, in our legitimate interest in helping the people who use our software, or to
          perform our contract with you.
        </li>
        <li>
          To keep the Services secure: sign-in and download records, and the check that a form is used by a person. We
          have a legitimate interest in preventing misuse of accounts, feed tokens and the website.
        </li>
        <li>
          To keep records of payments and refunds, as tax and company law oblige us to, and in our legitimate interest
          in establishing or defending legal claims.
        </li>
        <li>
          To understand, in aggregate, how the website is used and how fast it is, in our legitimate interest in
          improving it.
        </li>
      </ul>

      <h2>3. Paddle and our processors</h2>
      <p>
        Paddle sells Tenantry Pro to you as our merchant of record. It collects your payment and billing details itself,
        under its own <a href="https://www.paddle.com/legal/privacy">privacy notice</a>, and sends us the billing data
        described in section 1.
      </p>
      <p>
        We share data with sub-processors that operate the Services on our behalf, each under its own terms: Supabase
        (authentication and database), GitHub (sign-in, if you use it), Vercel (hosting, Web Analytics and Speed
        Insights), Resend (email) and Cloudflare (Turnstile, which checks that the sign-up, log-in and password reset
        forms are used by a person rather than a script). Some of them process data outside the UK and the EEA, under
        appropriate safeguards such as standard contractual clauses.
      </p>

      <h2>4. Cookies and analytics</h2>
      <p>
        We set only the cookies needed to keep you signed in. Paddle&apos;s script loads only at the checkout, or when
        you ask for the price in your currency, and Paddle can then set its own cookies, to prevent fraud and complete
        the checkout. Our analytics set no cookies: Vercel Web Analytics counts visits using a hash of the request that
        is discarded within 24 hours and cannot be used to identify you, and Speed Insights records how quickly pages
        load. Neither follows you across other websites. Any content blocker that blocks Vercel&apos;s analytics scripts
        stops both, and the website works the same without them.
      </p>

      <h2>5. Data retention</h2>
      <p>
        We retain account and entitlement data for as long as your account is active and as required for legal and
        accounting purposes. Package download records are deleted after 90 days, and Paddle&apos;s notifications 30 days
        after we act on them. You may request deletion subject to those obligations.
      </p>

      <h2>6. Your rights</h2>
      <p>
        Depending on your jurisdiction you may have rights to access, correct, export, or delete your personal data, to
        restrict it, to object to any use we base on a legitimate interest (section 2), and to complain to a
        data-protection authority (in the UK, the Information Commissioner&apos;s Office). Contact us to exercise them;
        we answer within one month.
      </p>

      <h2>7. Contact</h2>
      <p>
        Privacy enquiries: <a href="mailto:privacy@tenantry.dev">privacy@tenantry.dev</a>. Data controller:{' '}
        {LegalEntity.name}, {LegalEntity.address}.
      </p>
    </LegalPage>
  );
}
