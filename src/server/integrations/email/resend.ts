import 'server-only';
import { type EmailConfig } from '@/server/config/server-config';

/**
 * Transactional email through Resend's REST API (no SDK dependency). send.ts emails a customer and alerts.ts the
 * operator; what neither can send is stored, and unsent.ts sends it again.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

/** How long Resend may take to answer: an email is sent while a customer, or a run with a deadline, waits. */
const TIMEOUT_MS = 10_000;

/**
 * The request Resend is sent. The sender is a no-reply address, so replies go to `EMAIL_REPLY_TO` (support)
 * when it is set; it is required in production (server-config.ts).
 */
export function resendRequest(message: EmailMessage, email: EmailConfig) {
  return {
    from: email.from,
    ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    to: message.to,
    subject: message.subject,
    html: message.html,
  };
}

/**
 * `sent`, `failed` when sending it again can succeed (an outage, a rate limit or quota, a wrong API key), or `refused`
 * when it cannot, as Resend found the email itself invalid (an address it cannot parse).
 */
export type Delivery = 'sent' | 'failed' | 'refused';

/**
 * Sends the email once. Never throws. Resend sends an email with the same `key` once within 24 hours, so an attempt that
 * timed out after Resend accepted it is not sent twice, as long as the message stays the same.
 */
export async function deliver(message: EmailMessage, key: string, email: EmailConfig): Promise<Delivery> {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${email.resendApiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify(resendRequest(message, email)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return 'sent';

    console.error(`Email send failed (${response.status}): ${await response.text()}`);
    return response.status === 400 || response.status === 422 ? 'refused' : 'failed';
  } catch (error) {
    console.error('Email send threw:', error);
    return 'failed';
  }
}
