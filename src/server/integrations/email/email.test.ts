import { afterEach, describe, expect, it, vi } from 'vitest';
import { VESTED_RELEASES } from '@/constants/vesting';
import { testServerConfig } from '@/test/server-config';
import { alertOperator, resendAlerts } from './alerts';
import { resendRequest, sendEmail } from './send';
import {
  accessRevokedEmail,
  feedTokenCreatedEmail,
  grantWithdrawnEmail,
  vestingConfirmedEmail,
  welcomeProEmail,
} from './templates';

const SITE = 'https://sandbox.example.com';
const email = { resendApiKey: 're_test', from: 'Tenantry <noreply@tenantry.dev>', replyTo: 'support@tenantry.dev' };

describe('sendEmail', () => {
  afterEach(() => {
    vi.restoreAllMocks(); // the console spy
  });

  it('skips (returns false) without throwing when email is not configured', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);

    await expect(sendEmail({ to: 'a@b.com', subject: 's', html: '<p>x</p>' }, null)).resolves.toBe(false);
  });

  it('sends replies to EMAIL_REPLY_TO, from the configured no-reply sender', () => {
    const message = { to: 'cust@example.com', subject: 's', html: '<p>x</p>' };

    expect(resendRequest(message, email)).toEqual({
      from: 'Tenantry <noreply@tenantry.dev>',
      reply_to: 'support@tenantry.dev',
      ...message,
    });
    expect(resendRequest(message, { ...email, replyTo: null })).not.toHaveProperty('reply_to');
  });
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

// The stored alerts (operator_alerts), as src/server/db/operator-alerts.ts keeps them.
const stored = vi.hoisted(() => [] as { id: number; subject: string; detail: string; createdAt: Date }[]);
const recordUnsentAlert = vi.hoisted(() =>
  vi.fn(async (subject: string, detail: string) => {
    stored.push({ id: stored.length + 1, subject, detail, createdAt: new Date('2027-01-01T00:00:00Z') });
  }),
);
vi.mock('@/server/db/operator-alerts', () => ({
  recordUnsentAlert,
  listUnsentAlerts: async (limit: number) => stored.slice(0, limit),
  deleteUnsentAlert: async (id: number) => {
    stored.splice(
      stored.findIndex((alert) => alert.id === id),
      1,
    );
  },
}));

describe('alertOperator', () => {
  const resend = vi.fn<typeof fetch>(async () => new Response('{}', { status: 200 }));
  const sent = () => resend.mock.calls.map(([, init]) => JSON.parse(init?.body as string));

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks(); // the console spy
    resend.mockClear();
  });

  function stubResend() {
    vi.stubGlobal('fetch', resend);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  }

  it('emails the operator at ALERT_EMAIL, with the detail escaped', async () => {
    stubResend();

    await alertOperator(
      'GitHub grant failed for customer ctm_1',
      'Adding <octocat> & co failed',
      testServerConfig({ alertEmail: 'ops@example.com' }),
    );

    expect(sent()).toEqual([
      expect.objectContaining({
        from: 'Tenantry <noreply@example.com>',
        to: 'ops@example.com',
        subject: '[Tenantry alert] GitHub grant failed for customer ctm_1',
        html: '<p>Adding &#60;octocat&#62; &#38; co failed</p>',
      }),
    ]);
  });

  it('stores an alert it cannot email, and sends it on a later run, from any instance', async () => {
    stubResend();
    const config = testServerConfig({ alertEmail: 'ops@example.com' });

    await alertOperator('Sent', 'detail', config);
    await expect(resendAlerts(config)).resolves.toBe(0);
    resend.mockResolvedValueOnce(new Response('quota', { status: 429 }));
    await alertOperator('Not sent', 'detail', config);
    await alertOperator('No provider', 'detail', testServerConfig({ alertEmail: 'ops@example.com', email: null }));
    expect(stored.map((alert) => alert.subject)).toEqual(['Not sent']);

    resend.mockResolvedValueOnce(new Response('quota', { status: 429 }));
    await expect(resendAlerts(config)).resolves.toBe(1);
    await expect(resendAlerts(config)).resolves.toBe(0);

    expect(stored).toEqual([]);
    expect(sent().at(-1)).toMatchObject({
      subject: '[Tenantry alert] Not sent',
      html: expect.stringContaining('First sent at 2027-01-01T00:00:00.000Z'),
    });
  });

  it('counts an alert it can neither email nor store, once', async () => {
    stubResend();
    const config = testServerConfig({ alertEmail: 'ops@example.com' });
    resend.mockResolvedValueOnce(new Response('quota', { status: 429 }));
    recordUnsentAlert.mockRejectedValueOnce(new Error('database unreachable'));

    await alertOperator('Lost', 'detail', config);

    await expect(resendAlerts(config)).resolves.toBe(1);
    await expect(resendAlerts(config)).resolves.toBe(0);
  });

  it('only logs the alert when ALERT_EMAIL is not set', async () => {
    stubResend();

    await alertOperator('Job evt_1 failed for good', 'detail', testServerConfig({ alertEmail: null }));

    expect(resend).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith('ALERT: Job evt_1 failed for good. detail');
  });
});
