import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

const processJobs = vi.hoisted(() => vi.fn());
vi.mock('@/server/billing/process-jobs', () => ({ processJobs }));
const takeUndeliveredAlerts = vi.hoisted(() => vi.fn());
vi.mock('@/server/integrations/email/alerts', () => ({ takeUndeliveredAlerts }));
vi.mock('@/server/config/server-config', () => ({ serverConfig: () => ({ cronSecret: 'cron-secret' }) }));

const request = (authorization?: string) =>
  new Request('https://tenantry.dev/api/jobs', { headers: authorization ? { authorization } : {} });

describe('/api/jobs', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    takeUndeliveredAlerts.mockReturnValue(0);
    processJobs.mockResolvedValue({ processed: 2, retrying: 1, failed: 0 });
  });

  it.each([undefined, 'Bearer wrong', 'cron-secret', 'Bearer cron-secret '.repeat(2)])(
    'refuses a caller without the cron secret (%s)',
    async (authorization) => {
      expect((await GET(request(authorization))).status).toBe(401);
      expect(processJobs).not.toHaveBeenCalled();
    },
  );

  it.each([GET, POST])('runs the due jobs and says how they went', async (method) => {
    const before = Date.now();

    const response = await method(request('Bearer cron-secret'));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: 'ok',
      processed: 2,
      retrying: 1,
      failed: 0,
      undeliveredAlerts: 0,
    });
    expect(processJobs.mock.calls[0][0].deadline).toBeGreaterThanOrEqual(before + 45_000);
    expect(processJobs.mock.calls[0][0].deadline).toBeLessThan(before + 60_000);
  });

  it('answers 500 when an alert could not be emailed, so a monitor that calls it tells the operator instead', async () => {
    takeUndeliveredAlerts.mockReturnValue(1);

    const response = await GET(request('Bearer cron-secret'));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({ processed: 2, undeliveredAlerts: 1 });
  });

  it('answers 500 when the jobs cannot be claimed, so a monitor that calls it notices', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    processJobs.mockRejectedValue(new Error('database unreachable'));

    expect((await GET(request('Bearer cron-secret'))).status).toBe(500);
  });
});
