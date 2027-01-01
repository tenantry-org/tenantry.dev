import 'server-only';
import { randomUUID } from 'node:crypto';
import { serverConfig } from '@/server/config/server-config';
import { recordUnsentEmail } from '@/server/db/unsent-emails';
import { deliver } from '@/server/integrations/email/resend';

/** The alerts this server instance could neither email nor store since it was last asked. */
let lost = 0;

/** How many alerts were lost since the last call: neither emailed nor stored. */
export function takeLostAlerts(): number {
  const gone = lost;
  lost = 0;
  return gone;
}

/**
 * Tells the operator about a failure that needs them. Always logged; also emailed to `ALERT_EMAIL` when it
 * is set (it is required in production). One that cannot be emailed is stored, and sent by a later run (unsent.ts).
 * Never throws.
 */
export async function alertOperator(subject: string, detail: string, config = serverConfig()): Promise<void> {
  console.error(`ALERT: ${subject}. ${detail}`);

  // Without a mail provider (allowed outside production) nothing was meant to be sent.
  if (!config.alertEmail || !config.email) return;

  const key = randomUUID();
  const message = {
    to: config.alertEmail,
    subject: `[Tenantry alert] ${subject}`,
    html: `<p>${escapeHtml(detail)}</p><p>Raised at ${new Date().toISOString()}.</p>`,
  };
  if ((await deliver(message, key, config.email)) === 'sent') return;

  console.error(`ALERT NOT EMAILED: ${subject}`);
  try {
    await recordUnsentEmail({ kind: 'alert', ...message, key });
  } catch (error) {
    lost += 1;
    console.error(`ALERT NOT STORED: ${subject}:`, error);
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.codePointAt(0)};`);
}
