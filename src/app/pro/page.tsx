import { Fragment, Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Header from '@/components/home/header/header';
import { Footer } from '@/components/home/footer/footer';
import { Pricing } from '@/components/home/pricing/pricing';
import { ProPriceSentence } from '@/components/home/pricing/pro-price-sentence';
import { Button } from '@/components/ui/button';
import { CodeFigure } from '@/components/shared/code-figure';
import { WORKFLOWS } from '@/components/pro/workflows';
import { ProofStrip } from '@/components/shared/proof-strip';
import { TrackedLink } from '@/components/shared/tracked-link';
import { DOTNET_SUPPORT, V1_NOT_BEFORE } from '@/constants/dotnet-support';
import { PRO_LIBRARIES, SUPPORT_REPLY_WITHIN } from '@/constants/pro-offer';
import { VESTING_RULES } from '@/constants/vesting';
import { latestDocsVersion, publishedSince } from '@/lib/docs-versions';
import { publicConfig } from '@/lib/public-config';

export const metadata: Metadata = {
  title: 'Tenantry Pro: multi-tenant migrations, provisioning and jobs',
  description:
    'For multi-tenant .NET apps: migrate and provision tenant databases or schemas, run jobs and messages as their tenant, audit changes and offboard tenants.',
  alternates: { canonical: '/pro' },
};

// When a team needs Pro, from the failures the migrations post lists and the workflows above.
const NEEDS_PRO = [
  'migrating each tenant database in a loop at startup gets slow, or one failure leaves tenants on different schemas',
  'a new tenant needs its database or schema created, migrated and seeded before its first request',
  'your jobs or messages run on Hangfire, Quartz.NET, MassTransit or Rebus and must run as their tenant',
  'a tenant leaves, and its rows, database or schema must be removed',
  'you need a record of who changed each tenant’s data, and when',
  'you want a schema per tenant, or some tenants in their own database and the rest in a shared one',
];

const ALSO = [
  {
    title: 'Schema per tenant and mixed mode',
    text: 'A schema per tenant on SQL Server and PostgreSQL, or per tenant a choice of its own database, its own schema or the shared database.',
    href: '/docs/pro/schema-per-tenant',
  },
  {
    title: 'Health checks',
    text: 'Health checks that probe every tenant database for its connection and pending migrations.',
    href: '/docs/pro/health-checks',
  },
  {
    title: 'Connection-string caching',
    text: 'Connection strings read from a secrets store, kept for a period, so the lookup runs once per tenant rather than for every context.',
    href: '/docs/pro/database-per-tenant',
  },
];

// The minor after the newest, for the example of a minor release: 0.6 → 0.7.
const [major, minor] = latestDocsVersion.version.split('.').map(Number);
const nextMinor = `${major}.${minor + 1}`;

const QUESTIONS = [
  {
    question: 'What does the subscription include?',
    answer: (
      <>
        {/* Pro's price from Paddle, so the page states it without Paddle.js; streamed in when the page is requested. */}
        <Suspense fallback={null}>
          <ProPriceSentence />
        </Suspense>
        {`Every Tenantry Pro release while you subscribe, a licence key, and email support with a reply within ${SUPPORT_REPLY_WITHIN}. Releases come from the package feed, Tenantry’s private NuGet feed. After 12 paid months in total or a year paid up front, you keep the releases published up to the end of the time you paid for when the subscription ends.`}
      </>
    ),
    link: { label: 'What you keep', href: '#subscription-ends' },
  },
  {
    question: 'How does my team install it, locally and in CI?',
    answer:
      'Create a feed token on your Pro access page and add the package feed to your nuget.config, which reads the token from an environment variable. NuGet then restores Tenantry Pro from the package feed and everything else from nuget.org. Up to 10 feed tokens can exist at once; one per developer machine and CI system lets you revoke each on its own. No GitHub account is needed, and everyone in your company, and in the companies it controls, may use Pro. The guide covers CI and Docker builds.',
    link: { label: 'Installation', href: '/docs/pro/installation' },
  },
  {
    question: 'Which versions and databases?',
    answer: `${DOTNET_SUPPORT}, each with its own EF Core version. Provisioning and migrations on SQL Server, PostgreSQL and MySQL. On MySQL, use Microting’s MIT-licensed fork of the Pomelo provider; Oracle’s provider is not supported. Schema per tenant on SQL Server and PostgreSQL. Jobs and messages with ${PRO_LIBRARIES}. MassTransit 8 is its open-source line, whose own support ended on 31 December 2026: later fixes depend on the open-source community. MassTransit 9, which is sold commercially, is not supported.`,
    link: { label: 'Compatibility', href: '/docs/pro/compatibility' },
  },
  {
    question: 'Is it production-ready?',
    answer: `Yes. The isolation is tested on every build against SQL Server, PostgreSQL, MySQL and SQLite. What can still change is the API: releases are numbered 0.x until 1.0, which comes no earlier than ${V1_NOT_BEFORE}, so a minor release (${latestDocsVersion.version} to ${nextMinor}) can change it, with the steps to update in its release notes. Pro releases each minor version with Core's.`,
    link: { label: 'Compatibility', href: '/docs/pro/compatibility' },
  },
  {
    question: 'Can I check a release’s packages?',
    answer: `Core’s, from the first release after 0.7.0. Each Core release attaches its packages to its GitHub release with their SHA-256 checksums, SBOMs and a build provenance attestation, which shows the release workflow built them from the tagged commit. Check those copies: NuGet.org signs the packages it serves, so its copies do not match the checksums. ${
      publishedSince('pro', 'v0.8.0')
        ? 'Pro’s, from 0.8.0. The SHA-256 checksums of each Pro release’s packages, signed with Sigstore by its release workflow, are in the public tenantry-pro-docs repository at the release’s tag, and the package feed serves the packages unchanged.'
        : 'Pro releases have no published checksums or attestation.'
    }`,
    link: [
      {
        label: 'Checking a Core release',
        href: 'https://github.com/tenantry-org/tenantry-core/blob/master/RELEASING.md#the-release',
      },
      ...(publishedSince('pro', 'v0.8.0')
        ? [{ label: 'Checking a Pro package', href: '/docs/pro/installation#checking-a-package' }]
        : []),
    ],
  },
  {
    question: 'Can I try Pro before I buy it?',
    answer:
      'Yes: your first 30 days work as the trial. Subscribe, use every release in full, and ask for a full refund within 30 days of your first purchase if Pro is not for you. It is offered once to each customer. Pro’s documentation and samples are public, so you can read how it works before you subscribe.',
    link: { label: 'Refund policy', href: '/legal/refunds' },
  },
  {
    question: 'Is Pro’s source available?',
    answer:
      'No. Pro ships as compiled packages with their debug symbols built in, so stack traces show Pro’s file names and line numbers, but a debugger cannot show its source. Pro’s documentation and samples are public. If Tenantry stops trading and the package feed goes offline for good, you can request the source of the releases you keep, as the last answer on this page sets out.',
  },
  {
    question: 'How does a company buy it?',
    answer:
      'Through the checkout on this site. Paddle runs it as our merchant of record and handles tax and invoices. There are no seats or tiers. If you need an invoice against a purchase order (on the yearly plan), a quote or answers to a security questionnaire, email support@tenantry.dev.',
    link: { label: 'EULA', href: '/legal/eula' },
  },
  {
    question: 'Can I ship Pro inside software my customers install?',
    answer:
      'Yes, as part of your application, including one your customers install or host themselves. They may not use Pro on its own.',
    link: { label: 'EULA', href: '/legal/eula' },
  },
  {
    question: 'Does it phone home?',
    answer:
      'No. The licence key is checked offline when the application starts, and it does not expire. It does not decide which releases you may use: your subscription and the EULA do.',
    link: { label: 'Licensing', href: '/docs/pro/licensing' },
  },
  {
    question: 'What happens when the subscription ends?',
    // The price cards and the first answer link here.
    id: 'subscription-ends',
    answer: `After 12 paid months in total, gaps allowed, or a year paid up front, you keep every release published up to your vested-through date, the end of the time you paid for, with its later patches. The package feed keeps serving them and your licence key keeps working; later releases are not licensed to you. With less paid time, your licence to Pro ends with the subscription. An application already in production may keep running, once, for as long as you had paid for, up to 90 days, while you replace Pro. Only a refund, credit or chargeback takes kept releases away. If you subscribe again, the paid time you kept still counts. A kept Pro minor stays on the Core minor of the same number (Pro ${latestDocsVersion.version} on Core ${latestDocsVersion.version}.x).`,
    link: [
      { label: 'EULA', href: VESTING_RULES },
      { label: 'Compatibility', href: '/docs/pro/compatibility#tenantry-core' },
    ],
  },
  {
    question: 'How long is a release patched?',
    answer:
      'Until 1.0, security fixes are released as a patch to the latest two Pro minor versions. Pro minor versions released before Tenantry Pro went on sale were internal development builds, and they are not patched.',
    link: {
      label: 'Licensing',
      href: publishedSince('pro', 'v0.8.0') ? '/docs/pro/licensing#security-patches' : '/docs/pro/licensing',
    },
  },
  {
    question: 'What if Tenantry stops?',
    answer:
      'Core stays Apache-2.0 on GitHub, and the Pro releases you keep stay licensed and keep working, as when a subscription ends. If Tenantry fully ceases commercial operations and the package feed goes offline permanently, you can request copies of the packages of those releases, with a copy of their source code, by email to support@tenantry.dev.',
    link: { label: 'EULA', href: '/legal/eula' },
  },
];

export default function ProPage() {
  return (
    <>
      <Header pricingHref={'#pricing'} />
      <main id={'main'}>
        <section className={'border-b border-border/70'}>
          <div className={'mx-auto max-w-6xl px-4 pb-16 pt-16 md:px-8 md:pt-24'}>
            <p className={'text-sm font-medium text-link'}>Tenantry Pro</p>
            <h1 className={'mt-3 max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-5xl'}>
              Provision and offboard tenants, migrate their databases, run their jobs and audit their changes
            </h1>
            <p className={'mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground'}>
              Pro builds on the free, open-source Tenantry Core. With a database or schema per tenant, it creates them
              and migrates them all as a deployment step. With any layout, a shared database included, it runs Hangfire,
              Quartz.NET, MassTransit and Rebus work as its tenant, keeps an audit log of each tenant’s changes, and
              offboards a tenant by deleting its rows or dropping its database or schema. One price covers your whole
              company.
            </p>
            <div className={'mt-8 flex flex-wrap items-center gap-3'}>
              <Button asChild size={'lg'}>
                <TrackedLink href={'#pricing'} event={'See pricing'} data={{ from: 'pro' }}>
                  {publicConfig().checkoutEnabled ? 'Subscribe to Pro' : 'See pricing'}{' '}
                  <ArrowRight className={'h-4 w-4'} />
                </TrackedLink>
              </Button>
              <Button asChild size={'lg'} variant={'outline'}>
                <Link href={'/docs/pro'}>Pro docs</Link>
              </Button>
            </div>
            <p className={'mt-4 text-sm text-muted-foreground'}>
              Try it for 30 days: a{' '}
              <Link href={'/legal/refunds'} className={'text-link hover:underline'}>
                full refund on your first purchase
              </Link>{' '}
              if it is not for you, once per customer.
            </p>
            <div className={'mt-10 max-w-2xl rounded-xl border border-border bg-card p-5 text-sm leading-relaxed'}>
              <h2 className={'font-semibold'}>Do I need Pro?</h2>
              <p className={'mt-2 text-muted-foreground'}>
                Not to keep tenants’ data apart: Core does that, with a shared database or a database per tenant. Core
                already runs your own background work as a tenant with ITenantScopeFactory; Pro adds the Hangfire,
                Quartz.NET, MassTransit and Rebus integrations. Pro is for when:
              </p>
              <ul className={'mt-2 list-disc pl-5 text-muted-foreground'}>
                {NEEDS_PRO.map((need) => (
                  <li key={need}>{need}</li>
                ))}
              </ul>
              <p className={'mt-2 text-muted-foreground'}>Until then, Core is all you need.</p>
            </div>
          </div>
        </section>

        <ProofStrip samples={'all'} />

        {WORKFLOWS.map((workflow, index) => (
          <section key={workflow.title} className={index > 0 ? 'border-t border-border/70' : undefined}>
            <div
              className={
                'mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:px-8 md:py-20 lg:grid-cols-[0.9fr_1.1fr]'
              }
            >
              <div>
                <h2 className={'text-2xl font-bold tracking-tight md:text-3xl'}>{workflow.title}</h2>
                <p className={'mt-4 leading-relaxed text-muted-foreground'}>{workflow.text}</p>
                <Link
                  href={workflow.link.href}
                  className={'mt-6 inline-flex items-center gap-1 text-sm font-medium text-link hover:underline'}
                >
                  {workflow.link.label} <ArrowRight className={'h-3.5 w-3.5'} />
                </Link>
              </div>
              <div className={'flex min-w-0 flex-col gap-6'}>
                <CodeFigure code={workflow.code} caption={workflow.caption} />
                {workflow.output && (
                  <CodeFigure code={workflow.output.text} caption={workflow.output.caption} lang={'text'} />
                )}
              </div>
            </div>
          </section>
        ))}

        <section className={'border-t border-border/70 bg-surface'}>
          <div className={'mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-20'}>
            <h2 className={'text-2xl font-bold tracking-tight md:text-3xl'}>Also in Pro</h2>
            <div className={'mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3'}>
              {ALSO.map((item) => (
                <Link
                  key={item.title}
                  href={item.href}
                  className={'rounded-xl border border-border bg-card p-6 transition-colors hover:border-primary/40'}
                >
                  <h3 className={'font-semibold'}>{item.title}</h3>
                  <p className={'mt-2 text-sm leading-relaxed text-muted-foreground'}>{item.text}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className={'border-t border-border/70'}>
          <div className={'mx-auto max-w-3xl px-4 py-16 md:px-8 md:py-20'}>
            <h2 className={'text-2xl font-bold tracking-tight md:text-3xl'}>Before you buy</h2>
            <dl className={'mt-8 flex flex-col gap-8'}>
              {QUESTIONS.map((item) => (
                <div key={item.question} id={item.id} className={'scroll-mt-16'}>
                  <dt className={'font-semibold'}>{item.question}</dt>
                  <dd className={'mt-2 leading-relaxed text-muted-foreground'}>
                    {item.answer}
                    {[item.link ?? []].flat().map((link) => (
                      <Fragment key={link.href}>
                        {' '}
                        <TrackedLink
                          href={link.href}
                          event={'Pro question link'}
                          data={{ to: link.href }}
                          className={'text-link hover:underline'}
                        >
                          {link.label}
                        </TrackedLink>
                      </Fragment>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <Pricing proLink={false} />
      </main>
      <Footer />
    </>
  );
}
