import 'server-only';
import { randomUUID } from 'node:crypto';
import { serverConfig } from '@/server/config/server-config';
import { recordUnsentEmail } from '@/server/db/unsent-emails';
import { alertOperator } from '@/server/integrations/email/alerts';
import { deliver, type EmailMessage } from '@/server/integrations/email/resend';

export type { EmailMessage } from '@/server/integrations/email/resend';

/**
 * Emails a customer. Purchase receipts are Paddle's (the merchant of record); these are onboarding and lifecycle notices.
 * Returns true if Resend accepted it. Otherwise it is stored, and sent by a later run (unsent.ts), or the operator is
 * alerted when it cannot be. Never throws. Where email is not configured (allowed outside production), it is logged and
 * skipped, so the webhook works before email is wired up.
 */
export async function sendEmail(message: EmailMessage, config = serverConfig()): Promise<boolean> {
  if (!config.email) {
    console.info(`Email skipped (RESEND_API_KEY not set): "${message.subject}" → ${message.to}`);
    return false;
  }

  const key = randomUUID();
  const delivery = await deliver(message, key, config.email);
  if (delivery === 'sent') return true;

  try {
    if (delivery === 'refused') throw new Error('Resend refused it as invalid');
    await recordUnsentEmail({ kind: 'customer', ...message, key });
  } catch (error) {
    console.error(`Email to ${message.to} not sent or stored:`, error);
    await alertOperator(
      'A customer email was not sent',
      `"${message.subject}" to ${message.to} could not be sent, and will not be sent again: ${String(error)}. Send it by hand.`,
      config,
    );
  }

  return false;
}
