import 'server-only';
import { getPaddleInstance } from '@/server/integrations/paddle/get-paddle-instance';

/** The parts of a Paddle customer the customers table records (billing/apply-paddle-event.ts: requireCustomer). */
export interface PaddleCustomer {
  id: string;
  email: string;
  updatedAt: string;
}

/** The customer as Paddle holds it now, for one whose own notification has not arrived. */
export async function getCustomer(customerId: string, paddle = getPaddleInstance()): Promise<PaddleCustomer> {
  return paddle.customers.get(customerId);
}
