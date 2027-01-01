import 'server-only';
import { createServiceRoleClient } from '@/server/db/service-role-client';

/**
 * The emails that could not be sent (`unsent_emails`, supabase/migrations/20270101090000_unsent_emails.sql), kept until
 * integrations/email/unsent.ts sends them.
 */
export interface UnsentEmail {
  id: number;
  /** An `alert` to the operator, or a `customer`'s notice. */
  kind: 'alert' | 'customer';
  to: string;
  subject: string;
  html: string;
  /** The idempotency key of every attempt, so Resend sends the email once. */
  key: string;
  createdAt: Date;
}

export async function recordUnsentEmail(email: Omit<UnsentEmail, 'id' | 'createdAt'>): Promise<void> {
  const { error } = await createServiceRoleClient().from('unsent_emails').insert({
    kind: email.kind,
    recipient: email.to,
    subject: email.subject,
    html: email.html,
    idempotency_key: email.key,
  });

  if (error) throw error;
}

/** The oldest emails not sent yet, at most `limit` of them. */
export async function listUnsentEmails(limit: number): Promise<UnsentEmail[]> {
  const { data, error } = await createServiceRoleClient()
    .from('unsent_emails')
    .select('id,kind,recipient,subject,html,idempotency_key,created_at')
    .order('id')
    .limit(limit);

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    kind: row.kind === 'alert' ? 'alert' : 'customer',
    to: row.recipient,
    subject: row.subject,
    html: row.html,
    key: row.idempotency_key,
    createdAt: new Date(row.created_at),
  }));
}

export async function deleteUnsentEmail(id: number): Promise<void> {
  const { error } = await createServiceRoleClient().from('unsent_emails').delete().eq('id', id);

  if (error) throw error;
}
