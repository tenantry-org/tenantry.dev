import 'server-only';
import { type ServerConfig, serverConfig } from '@/server/config/server-config';
import { deleteUnsentEmail, listUnsentEmails, type UnsentEmail } from '@/server/db/unsent-emails';
import { alertOperator, takeLostAlerts } from '@/server/integrations/email/alerts';
import { deliver } from '@/server/integrations/email/resend';

/** How many emails one run sends again: an outage of the mail provider can leave many. */
const RESEND_LIMIT = 20;

/**
 * How long a customer's email is tried for: Resend knows an email it has already sent for 24 hours, and a notice about
 * the customer's access is out of date by then. An alert is tried until it is sent.
 */
const CUSTOMER_EMAIL_HOURS = 24;

/**
 * Sends the emails that could not be sent before, oldest first, and returns how many are still unsent. The routes a
 * scheduler calls (/api/jobs, /api/reconcile) run it and answer 500 while any is left, without their heartbeat, so a
 * monitor tells the operator by a way that is not email. Stops at the first that fails again. Throws when the stored
 * emails cannot be read, which those routes answer 500 to as well.
 */
export async function resendUnsentEmails(config = serverConfig(), now = new Date()): Promise<number> {
  const lost = takeLostAlerts();
  if (!config.email) return lost;

  const unsent = await listUnsentEmails(RESEND_LIMIT);
  const expired = new Date(now.getTime() - CUSTOMER_EMAIL_HOURS * 3_600_000);
  let settled = 0;
  for (const email of unsent) {
    const gaveUp = email.kind === 'customer' && email.createdAt < expired;
    const delivery = gaveUp ? 'refused' : await deliver(email, email.key, config.email);
    if (delivery === 'failed' || (delivery === 'refused' && email.kind === 'alert')) break;

    // Deleted first: a failure here leaves the email for the next run rather than an alert each time.
    await deleteUnsentEmail(email.id);
    if (delivery === 'refused') await alertNotSent(email, gaveUp, config);
    settled += 1;
  }

  // A full batch may not have been all of them: they are sent by the next run.
  return lost + unsent.length - settled + (settled === RESEND_LIMIT ? (await listUnsentEmails(1)).length : 0);
}

function alertNotSent(email: UnsentEmail, gaveUp: boolean, config: ServerConfig): Promise<void> {
  const reason = gaveUp ? `for ${CUSTOMER_EMAIL_HOURS} hours` : 'as Resend refused it';
  return alertOperator(
    'A customer email was not sent',
    `"${email.subject}" to ${email.to} could not be sent ${reason}, and will not be sent again. Send it by hand.`,
    config,
  );
}
