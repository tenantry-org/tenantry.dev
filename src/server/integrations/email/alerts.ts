import 'server-only';
import { type ServerConfig, serverConfig } from '@/server/config/server-config';
import { deleteUnsentAlert, listUnsentAlerts, recordUnsentAlert } from '@/server/db/operator-alerts';
import { sendEmail } from '@/server/integrations/email/send';

/** How many unsent alerts one run sends again: an outage of the mail provider can leave many. */
const RESEND_LIMIT = 20;

/** The alerts this server instance could neither email nor store since it was last asked. */
let lost = 0;

/**
 * Tells the operator about a failure that needs them. Always logged; also emailed to `ALERT_EMAIL` when it
 * is set (it is required in production). One that cannot be emailed is stored, and sent by resendAlerts. Never throws.
 */
export async function alertOperator(subject: string, detail: string, config = serverConfig()): Promise<void> {
  console.error(`ALERT: ${subject}. ${detail}`);

  // Without a mail provider (allowed outside production) nothing was meant to be sent.
  if (!config.alertEmail || !config.email || (await emailAlert(subject, detail, config))) return;

  console.error(`ALERT NOT EMAILED: ${subject}`);
  try {
    await recordUnsentAlert(subject, detail);
  } catch (error) {
    lost += 1;
    console.error(`ALERT NOT STORED: ${subject}:`, error);
  }
}

/**
 * Emails the alerts that could not be emailed before, oldest first, and returns how many are still unsent. The routes
 * a scheduler calls (/api/jobs, /api/reconcile) run it and answer 500 while any is left, without their heartbeat, so a
 * monitor tells the operator by a way that is not email. Stops at the first that fails again. Throws when the stored
 * alerts cannot be read, which those routes answer 500 to as well.
 */
export async function resendAlerts(config = serverConfig()): Promise<number> {
  const gone = lost;
  lost = 0;
  if (!config.alertEmail || !config.email) return gone;

  const unsent = await listUnsentAlerts(RESEND_LIMIT);
  let sent = 0;
  for (const alert of unsent) {
    const detail = `${alert.detail} (First sent at ${alert.createdAt.toISOString()}, when the email failed.)`;
    if (!(await emailAlert(alert.subject, detail, config))) break;
    await deleteUnsentAlert(alert.id);
    sent += 1;
  }

  // A full batch may not have been all of them: they are sent by the next run.
  return gone + unsent.length - sent + (sent === RESEND_LIMIT ? (await listUnsentAlerts(1)).length : 0);
}

async function emailAlert(subject: string, detail: string, config: ServerConfig): Promise<boolean> {
  return sendEmail(
    { to: config.alertEmail!, subject: `[Tenantry alert] ${subject}`, html: `<p>${escapeHtml(detail)}</p>` },
    config.email,
  );
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.codePointAt(0)};`);
}
