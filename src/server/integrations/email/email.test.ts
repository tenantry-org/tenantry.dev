import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VESTED_RELEASES } from '@/constants/vesting';
import { testServerConfig } from '@/test/server-config';
import { alertOperator } from './alerts';
import { resendRequest } from './resend';
import { sendEmail } from './send';
import { resendUnsentEmails } from './unsent';
import {
  accessRevokedEmail,
  feedTokenCreatedEmail,
  grantWithdrawnEmail,
  vestingConfirmedEmail,
  welcomeProEmail,
} from './templates';

const SITE = 'https://sandbox.example.com';
const email = { resendApiKey: 're_test', from: 'Tenantry <noreply@tenantry.dev>', replyTo: 'support@tenantry.dev' };

it('sends replies to EMAIL_REPLY_TO, from the configured no-reply sender', () => {
  const message = { to: 'cust@example.com', subject: 's', html: '<p>x</p>' };

  expect(resendRequest(message, email)).toEqual({
    from: 'Tenantry <noreply@tenantry.dev>',
    reply_to: 'support@tenantry.dev',
    ...message,
  });
  expect(resendRequest(message, { ...email, replyTo: null })).not.toHaveProperty('reply_to');
});

describe('email templates', () => {
  it("welcomeProEmail targets the customer and links this environment's Pro dashboard", () => {
    const msg = welcomeProEmail('cust@example.com', SITE);

    expect(msg.to).toBe('cust@example.com');
    expect(msg.subject).toMatch(/Tenantry Pro/);
    expect(msg.html).toContain(`href="${SITE}/dashboard/pro"`);
  });

  it("welcomeProEmail gives this environment's package feed and asks for a feed token, with no GitHub step", () => {
    const { html } = welcomeProEmail('cust@example.com', SITE);

    expect(html).toContain(`<code>${SITE}/feed/v3/index.json</code>`);
    expect(html).toContain('create a feed token');
    expect(html).toContain(`href="${SITE}/dashboard/pro/install"`);
    expect(html).not.toMatch(/github/i);
  });

  it('welcomeProEmail says which account to log in with: purchases are matched to accounts by email address', () => {
    expect(welcomeProEmail('cust@example.com', SITE).html).toContain('Log in to Tenantry with this email address');
  });

  it('welcomeProEmail does not promise the licence key is there yet: in manual issuing it appears once issued', () => {
    const { html } = welcomeProEmail('cust@example.com', SITE);

    expect(html).toContain('The same page shows your licence key once it is issued.');
    expect(html).not.toContain('The same page has your licence key.');
  });

  it('feedTokenCreatedEmail names the token, escaping its name, and links the access page to revoke it', () => {
    const { to, html } = feedTokenCreatedEmail(
      'cust@example.com',
      { name: '<img src=x onerror=alert(1)> & co', prefix: 'tpf_ab12' },
      SITE,
    );

    expect(to).toBe('cust@example.com');
    expect(html).toContain('&#60;img src=x onerror=alert(1)&#62; &#38; co');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('<code>tpf_ab12</code>');
    expect(html).toContain(`href="${SITE}/dashboard/pro"`);
  });

  it("accessRevokedEmail targets the customer, mentions ending, and links this environment's pricing", () => {
    const msg = accessRevokedEmail('cust@example.com', null, null, false, SITE);

    expect(msg.to).toBe('cust@example.com');
    expect(msg.html).toMatch(/ended|removed/i);
    expect(msg.html).toContain(`href="${SITE}/#pricing"`);
  });

  it('describes the vested releases in the shared wording, and links the rules', () => {
    const date = new Date('2027-01-01T00:00:00Z');
    const withdrawn = grantWithdrawnEmail(
      'cust@example.com',
      { kind: 'annual_term', vestedThrough: new Date('2027-06-01T00:00:00Z'), withdrawnReason: 'refund' },
      date,
      SITE,
    );
    for (const msg of [
      vestingConfirmedEmail('cust@example.com', date, false, SITE),
      accessRevokedEmail('cust@example.com', date, null, false, SITE),
      withdrawn,
    ]) {
      expect(msg.html).toContain(VESTED_RELEASES);
      expect(msg.html).toContain('href="https://tenantry.dev/legal/eula#vesting"');
    }
  });

  it('tells a vested customer their date, and only an unvested one that their paid months still count', () => {
    const vested = accessRevokedEmail('cust@example.com', new Date('2027-01-01T00:00:00Z'), null, false, SITE).html;
    expect(vested).toContain('Your vested-through date is 1 January 2027.');
    expect(vested).not.toContain('still count');

    const unvested = accessRevokedEmail('cust@example.com', null, null, false, SITE).html;
    expect(unvested).toContain('no releases are vested, so the package feed now serves you none');
    expect(unvested).toContain('the paid months you have kept still count towards 12');
  });

  it('says the vested-through date moves on, or vesting comes, while paid time is still being served', () => {
    const runsTo = new Date('2027-03-01T00:00:00Z');
    const vested = accessRevokedEmail('cust@example.com', new Date('2027-02-10T00:00:00Z'), runsTo, false, SITE).html;
    expect(vested).toContain(
      'Your vested-through date is 10 February 2027, and it moves on to 1 March 2027 as the time you have paid for is served.',
    );

    const unvested = accessRevokedEmail('cust@example.com', null, runsTo, false, SITE).html;
    expect(unvested).toContain('no releases are vested yet, so the package feed serves you none for now');
    expect(unvested).toContain(
      'You have paid for time up to 1 March 2027, which brings your paid time to 12 paid months. By that date, the releases published up to it become vested',
    );
    expect(unvested).not.toContain(' if it brings');
    expect(unvested).toContain('Until they do, the releases you downloaded are not licensed for use, except to');

    // An annual term already vested to the end of the time paid for names that date.
    const term = accessRevokedEmail('cust@example.com', runsTo, runsTo, false, SITE).html;
    expect(term).toContain('Your vested-through date is 1 March 2027.');
    expect(term).not.toContain('moves on');
  });

  it('offers a wind-down while nothing is vested, but not once the latest payment has been returned', () => {
    const runsTo = new Date('2027-08-31T00:00:00Z');

    for (const date of [null, runsTo]) {
      const ended = accessRevokedEmail('cust@example.com', null, date, false, SITE).html;
      const returned = accessRevokedEmail('cust@example.com', null, date, true, SITE).html;
      expect(ended).toContain('except to wind down an application already in production');
      expect(returned).not.toContain('wind down');
      expect(returned).toContain('remove it from your applications');
    }
  });

  it('promises only the package feed, not repository access', () => {
    // A subscription gives access to the private package feed only; neither email may claim more.
    for (const msg of [
      welcomeProEmail('cust@example.com', SITE),
      accessRevokedEmail('cust@example.com', null, null, false, SITE),
    ]) {
      expect(msg.html).toContain('package feed');
      expect(msg.html).not.toMatch(/repositor|source code/i);
    }
  });
});

// The stored emails (unsent_emails), as src/server/db/unsent-emails.ts keeps them.
type Stored = { id: number; kind: string; to: string; subject: string; html: string; key: string; createdAt: Date };
const stored = vi.hoisted(() => [] as Stored[]);
const recordUnsentEmail = vi.hoisted(() =>
  vi.fn(async (message: Omit<Stored, 'id' | 'createdAt'>) => {
    stored.push({ id: stored.length + 1, ...message, createdAt: new Date() });
  }),
);
vi.mock('@/server/db/unsent-emails', () => ({
  recordUnsentEmail,
  listUnsentEmails: async (limit: number) => stored.slice(0, limit),
  deleteUnsentEmail: async (id: number) => {
    stored.splice(
      stored.findIndex((row) => row.id === id),
      1,
    );
  },
}));

const resend = vi.fn<typeof fetch>(async () => new Response('{}', { status: 200 }));
const sent = () => resend.mock.calls.map(([, init]) => JSON.parse(init?.body as string));
const keys = () => resend.mock.calls.map(([, init]) => new Headers(init?.headers).get('Idempotency-Key'));
const answerOnce = (status: number) => resend.mockResolvedValueOnce(new Response('no', { status }));
const config = testServerConfig({ alertEmail: 'ops@example.com' });
const notice = { to: 'cust@example.com', subject: 'Welcome', html: '<p>Hello</p>' };

beforeEach(() => {
  stored.length = 0;
  vi.stubGlobal('fetch', resend);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resend.mockClear();
  recordUnsentEmail.mockClear();
});

describe('sendEmail', () => {
  it('skips (returns false) without throwing when email is not configured', async () => {
    await expect(sendEmail(notice, testServerConfig({ email: null }))).resolves.toBe(false);
    expect(resend).not.toHaveBeenCalled();
    expect(stored).toEqual([]);
  });

  it('stores an email Resend does not accept, and sends it once on a later run, under the same key', async () => {
    answerOnce(429);
    await expect(sendEmail(notice, config)).resolves.toBe(false);
    resend.mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'));
    await expect(resendUnsentEmails(config)).resolves.toBe(1);
    await expect(resendUnsentEmails(config)).resolves.toBe(0);
    await expect(resendUnsentEmails(config)).resolves.toBe(0);

    expect(sent()).toEqual(Array.from({ length: 3 }, () => expect.objectContaining(notice)));
    expect(new Set(keys()).size).toBe(1);
    expect(keys()[0]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('gives Resend 10 seconds to answer', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    await sendEmail(notice, config);

    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(resend.mock.calls[0][1]?.signal).toBe(timeout.mock.results[0].value);
  });

  it('alerts the operator, rather than trying again, when Resend finds the email invalid', async () => {
    answerOnce(422);

    await expect(sendEmail(notice, config)).resolves.toBe(false);

    expect(stored).toEqual([]);
    expect(sent().at(-1)).toMatchObject({
      to: 'ops@example.com',
      subject: '[Tenantry alert] A customer email was not sent',
      html: expect.stringContaining('&#34;Welcome&#34; to cust@example.com'),
    });
  });

  it('alerts the operator when it can neither send nor store the email', async () => {
    answerOnce(500);
    recordUnsentEmail.mockRejectedValueOnce(new Error('database unreachable'));

    await expect(sendEmail(notice, config)).resolves.toBe(false);

    expect(sent().at(-1)).toMatchObject({ subject: '[Tenantry alert] A customer email was not sent' });
  });

  it('is given up on after 24 hours, with an alert, as the notice is out of date by then', async () => {
    answerOnce(500);
    await sendEmail(notice, config);

    await expect(resendUnsentEmails(config, new Date(Date.now() + 25 * 3_600_000))).resolves.toBe(0);

    expect(stored).toEqual([]);
    expect(sent()).toHaveLength(2);
    expect(sent()[1]).toMatchObject({ to: 'ops@example.com', html: expect.stringContaining('for 24 hours') });
  });
});

describe('alertOperator', () => {
  it('emails the operator at ALERT_EMAIL, with the detail escaped', async () => {
    await alertOperator('GitHub grant failed for customer ctm_1', 'Adding <octocat> & co failed', config);

    expect(sent()).toEqual([
      expect.objectContaining({
        from: 'Tenantry <noreply@example.com>',
        to: 'ops@example.com',
        subject: '[Tenantry alert] GitHub grant failed for customer ctm_1',
        html: expect.stringMatching(/^<p>Adding &#60;octocat&#62; &#38; co failed<\/p><p>Raised at \d{4}-/),
      }),
    ]);
  });

  it('stores an alert it cannot email, and sends it on a later run, from any instance, however late', async () => {
    await alertOperator('Sent', 'detail', config);
    await expect(resendUnsentEmails(config)).resolves.toBe(0);
    answerOnce(429);
    await alertOperator('Not sent', 'detail', config);
    await alertOperator('No provider', 'detail', testServerConfig({ alertEmail: 'ops@example.com', email: null }));
    expect(stored.map((alert) => alert.subject)).toEqual(['[Tenantry alert] Not sent']);

    answerOnce(429);
    await expect(resendUnsentEmails(config)).resolves.toBe(1);
    await expect(resendUnsentEmails(config, new Date(Date.now() + 72 * 3_600_000))).resolves.toBe(0);

    expect(stored).toEqual([]);
    expect(sent().at(-1)).toMatchObject({ subject: '[Tenantry alert] Not sent' });
  });

  it('counts an alert it can neither email nor store, once', async () => {
    answerOnce(429);
    recordUnsentEmail.mockRejectedValueOnce(new Error('database unreachable'));

    await alertOperator('Lost', 'detail', config);

    await expect(resendUnsentEmails(config)).resolves.toBe(1);
    await expect(resendUnsentEmails(config)).resolves.toBe(0);
  });

  it('only logs the alert when ALERT_EMAIL is not set', async () => {
    await alertOperator('Job evt_1 failed for good', 'detail', testServerConfig({ alertEmail: null }));

    expect(resend).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith('ALERT: Job evt_1 failed for good. detail');
  });
});
