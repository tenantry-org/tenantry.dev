import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { serverConfig } from '@/server/config/server-config';

/** Whether the request carries the cron secret, as `Authorization: Bearer <CRON_SECRET>`. */
export function isCronRequest(request: Request, cronSecret = serverConfig().cronSecret): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(request.headers.get('authorization') ?? ''), digest(`Bearer ${cronSecret}`));
}
