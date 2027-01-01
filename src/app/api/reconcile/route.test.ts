import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';

const reconcileEntitlements = vi.hoisted(() => vi.fn());
vi.mock('@/server/billing/reconcile-entitlements', () => ({ reconcileEntitlements }));
const resendUnsentEmails = vi.hoisted(() => vi.fn());
vi.mock('@/server/integrations/email/unsent', () => ({ resendUnsentEmails }));
const sendHeartbeat = vi.hoisted(() => vi.fn());
vi.mock('@/server/integrations/heartbeat', () => ({ sendHeartbeat }));
vi.mock('@/server/config/server-config', () => ({
  serverConfig: () => ({ cronSecret: 'cron-secret', heartbeats: { reconcile: 'https://beat.example/reconcile' } }),
}));

const run = (authorization = 'Bearer cron-secret') =>
  GET(new Request('https://tenantry.dev/api/reconcile', { headers: { authorization } }));

describe('GET /api/reconcile', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    reconcileEntitlements.mockResolvedValue({ enqueued: 3 });
    resendUnsentEmails.mockResolvedValue(0);
  });
  afterEach(() => vi.restoreAllMocks());

  it('refuses a request without the cron secret, and runs nothing', async () => {
    expect((await run('Bearer wrong')).status).toBe(401);
    expect(reconcileEntitlements).not.toHaveBeenCalled();
  });

  it('tells its heartbeat monitor only of a run that succeeded with every alert sent', async () => {
    expect((await run()).status).toBe(200);
    expect(sendHeartbeat).toHaveBeenCalledExactlyOnceWith('https://beat.example/reconcile');

    resendUnsentEmails.mockResolvedValue(1);
    const unsent = await run();
    expect(unsent.status).toBe(500);
    await expect(unsent.json()).resolves.toMatchObject({ enqueued: 3, unsentEmails: 1 });

    reconcileEntitlements.mockRejectedValue(new Error('database unreachable'));
    expect((await run()).status).toBe(500);
    expect(sendHeartbeat).toHaveBeenCalledOnce();
  });
});
