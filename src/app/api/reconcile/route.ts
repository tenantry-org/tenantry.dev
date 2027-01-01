import { reconcileEntitlements } from '@/server/billing/reconcile-entitlements';
import { isCronRequest } from '@/server/config/cron-request';
import { serverConfig } from '@/server/config/server-config';
import { resendAlerts } from '@/server/integrations/email/alerts';
import { sendHeartbeat } from '@/server/integrations/heartbeat';

// Reconciliation endpoint, wired for Vercel Cron (see vercel.json). Vercel invokes scheduled jobs with
// a GET request and an `Authorization: Bearer <CRON_SECRET>` header it injects automatically when the
// CRON_SECRET env var is set — so this works out of the box. Manual/external triggers can POST with the
// same bearer secret. Reconciling runs as customer jobs (see reconcile-entitlements.ts), so it also retries
// any job that failed. It reads the request's headers, so it is never prerendered.
export const maxDuration = 60; // reconcile asks Paddle for each customer's payments; give it headroom

async function handle(request: Request) {
  if (!isCronRequest(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // The run starts no job once 45 seconds have passed since it began, so the one it is running has the rest of
    // maxDuration to finish. Jobs it does not reach run in later drains.
    const result = await reconcileEntitlements({ budgetMs: 45_000 });
    const undeliveredAlerts = await resendAlerts();
    if (!undeliveredAlerts) await sendHeartbeat(serverConfig().heartbeats.reconcile);
    return Response.json(
      { status: undeliveredAlerts ? 'alerts not emailed' : 'ok', ...result, undeliveredAlerts },
      { status: undeliveredAlerts ? 500 : 200 },
    );
  } catch (error) {
    console.error('Reconcile failed:', error);
    return Response.json({ error: 'Reconcile failed' }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
