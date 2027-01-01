import { processJobs } from '@/server/billing/process-jobs';
import { isCronRequest } from '@/server/config/cron-request';
import { serverConfig } from '@/server/config/server-config';
import { resendUnsentEmails } from '@/server/integrations/email/unsent';
import { sendHeartbeat } from '@/server/integrations/heartbeat';

// Runs the due customer jobs: the Paddle events and reconciles whose last attempt failed, or that a run did not reach.
// Without a caller, a failed event waits for the next webhook or the daily reconcile run, so call it every few minutes,
// by GET or POST with `Authorization: Bearer <CRON_SECRET>` (docs/configuration.md, says what can). It reads the
// request's headers, so it is never prerendered.
export const maxDuration = 60;

async function handle(request: Request) {
  if (!isCronRequest(request)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // No job starts after 45 seconds, so the one running has the rest of maxDuration to finish.
    const jobs = await processJobs({ deadline: Date.now() + 45_000 });
    const unsentEmails = await resendUnsentEmails();
    if (!unsentEmails) await sendHeartbeat(serverConfig().heartbeats.jobs);
    return Response.json(
      { status: unsentEmails ? 'emails not sent' : 'ok', ...jobs, unsentEmails },
      { status: unsentEmails ? 500 : 200 },
    );
  } catch (error) {
    console.error('Running the customer jobs failed:', error);
    return Response.json({ error: 'Running the jobs failed' }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
