import 'server-only';
import { createServiceRoleClient } from '@/server/db/service-role-client';

/**
 * The operator's alerts that could not be emailed (`operator_alerts`,
 * supabase/migrations/20270101090000_operator_alerts.sql), kept until integrations/email/alerts.ts sends them.
 */
export interface UnsentAlert {
  id: number;
  subject: string;
  detail: string;
  createdAt: Date;
}

export async function recordUnsentAlert(subject: string, detail: string): Promise<void> {
  const { error } = await createServiceRoleClient().from('operator_alerts').insert({ subject, detail });

  if (error) throw error;
}

/** The oldest alerts not sent yet, at most `limit` of them. */
export async function listUnsentAlerts(limit: number): Promise<UnsentAlert[]> {
  const { data, error } = await createServiceRoleClient()
    .from('operator_alerts')
    .select('id,subject,detail,created_at')
    .order('id')
    .limit(limit);

  if (error) throw error;

  return (data ?? []).map((row) => ({
    id: row.id,
    subject: row.subject,
    detail: row.detail,
    createdAt: new Date(row.created_at),
  }));
}

export async function deleteUnsentAlert(id: number): Promise<void> {
  const { error } = await createServiceRoleClient().from('operator_alerts').delete().eq('id', id);

  if (error) throw error;
}
