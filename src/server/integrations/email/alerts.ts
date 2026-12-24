import 'server-only';
import { serverConfig } from '@/server/config/server-config';
import { sendEmail } from '@/server/integrations/email/send';

let undelivered = 0;

/**
 * How many alerts this server instance could not email since it was last asked. The routes a scheduler calls
 * (/api/jobs, /api/reconcile) answer 500 when there are any, so a scheduler that reports failed calls tells the
 * operator by a way that is not email.
 */
export function takeUndeliveredAlerts(): number {
  const count = undelivered;
  undelivered = 0;
  return count;
}

/**
 * Tells the operator about a failure that needs them. Always logged; also emailed to `ALERT_EMAIL` when it
 * is set (it is required in production). Never throws.
 */
export async function alertOperator(subject: string, detail: string, config = serverConfig()): Promise<void> {
  console.error(`ALERT: ${subject}. ${detail}`);

  if (!config.alertEmail) return;

  const sent = await sendEmail(
    { to: config.alertEmail, subject: `[Tenantry alert] ${subject}`, html: `<p>${escapeHtml(detail)}</p>` },
    config.email,
  );
  // Without a mail provider (allowed outside production) nothing was meant to be sent.
  if (!sent && config.email) {
    undelivered += 1;
    console.error(`ALERT NOT EMAILED: ${subject}`);
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.codePointAt(0)};`);
}
