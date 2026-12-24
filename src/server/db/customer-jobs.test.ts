import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Webhooks } from '@paddle/paddle-node-sdk';
import { transactionEvent } from '@/test/paddle-events';
import type { FakeCall } from '@/test/fake-supabase';
import type { Tables } from '@/lib/supabase/database.types';
import {
  claimJobs,
  countPendingJobsBefore,
  deleteDoneJobsBefore,
  enqueuePaddleEvent,
  enqueueReconcileJobs,
  eventCustomerId,
  type Job,
  MAX_ATTEMPTS,
  PaddleEventJson,
  retryDelayMinutes,
  retryJob,
} from './customer-jobs';

const state = vi.hoisted(() => ({
  calls: [] as FakeCall[],
  inserted: [] as unknown[],
  claimed: [] as unknown[],
  // customer_jobs' ids as the database keeps them, when a test sets them: an upsert that ignores duplicates stores
  // and returns a row only if its id is new.
  jobs: null as Set<string> | null,
}));

vi.mock('@/server/db/service-role-client', async () => {
  const { fakeSupabase } = await import('@/test/fake-supabase');
  return {
    createServiceRoleClient: () =>
      fakeSupabase(
        {
          customer_jobs: {
            get list() {
              return state.jobs ? storeLastUpsert(state.jobs) : state.inserted;
            },
          },
        },
        state.calls,
        { claim_customer_jobs: () => state.claimed },
      ),
  };
});

function storeLastUpsert(jobs: Set<string>): unknown[] {
  const upsert = state.calls.findLast((call) => call.table === 'customer_jobs' && call.method === 'upsert');
  const { id } = upsert!.args[0] as { id: string };
  if (jobs.has(id)) return [];
  jobs.add(id);
  return [{ id }];
}

const subscriptionCreated: PaddleEventJson = {
  event_id: 'evt_1',
  event_type: 'subscription.created',
  occurred_at: '2026-09-28T10:00:00Z',
  notification_id: 'ntf_1',
  data: { id: 'sub_1', customer_id: 'ctm_1' },
};

beforeEach(() => {
  state.calls.length = 0;
  state.jobs = null;
});

describe('eventCustomerId', () => {
  it('reads the customer an event concerns', () => {
    expect(eventCustomerId(subscriptionCreated)).toBe('ctm_1');
    expect(eventCustomerId({ ...subscriptionCreated, event_type: 'customer.created', data: { id: 'ctm_2' } })).toBe(
      'ctm_2',
    );
    expect(
      eventCustomerId({
        ...subscriptionCreated,
        event_type: 'transaction.completed',
        data: { id: 'txn_1', customer_id: 'ctm_3', subscription_id: 'sub_3' },
      }),
    ).toBe('ctm_3');
    expect(eventCustomerId({ ...subscriptionCreated, event_type: 'product.created', data: { id: 'pro_1' } })).toBe(
      null,
    );
  });
});

describe('retryDelayMinutes', () => {
  it('doubles from a minute and caps at an hour', () => {
    expect([1, 2, 3, 4, 7, 8, 12].map(retryDelayMinutes)).toEqual([1, 2, 4, 8, 60, 60, 60]);
  });
});

describe('enqueuePaddleEvent', () => {
  // A replay from Paddle is a new notification of the same event.
  const replay: PaddleEventJson = { ...subscriptionCreated, notification_id: 'ntf_2' };

  it('stores a notification as a job with its id', async () => {
    state.inserted = [{ id: 'ntf_1' }];
    await expect(enqueuePaddleEvent(subscriptionCreated)).resolves.toBe(true);
    expect(state.calls).toContainEqual({
      table: 'customer_jobs',
      method: 'upsert',
      args: [
        {
          id: 'ntf_1',
          kind: 'paddle_event',
          customer_id: 'ctm_1',
          occurred_at: '2026-09-28T10:00:00Z',
          event_type: 'subscription.created',
          payload: subscriptionCreated,
        },
        { onConflict: 'id', ignoreDuplicates: true },
      ],
    });
  });

  it("stores a transaction's payment attempts without their card or PayPal details", async () => {
    const card = { type: 'visa', last4: '4242', expiry_month: 1, expiry_year: 2030, cardholder_name: 'Ada Lovelace' };
    const attempt = {
      payment_attempt_id: 'pay_1',
      stored_payment_method_id: 'paymtd_1',
      amount: '3900',
      status: 'captured',
      created_at: '2026-09-01T00:05:00Z',
    };
    const event = transactionEvent({ eventId: 'evt_txn' });
    const completed: PaddleEventJson = {
      ...event,
      data: {
        ...event.data,
        payments: [
          { ...attempt, method_details: { type: 'card', card } },
          { ...attempt, payment_attempt_id: 'pay_2', method_details: { type: 'paypal', card: null } },
        ],
      },
    };
    state.inserted = [{ id: completed.notification_id }];

    await enqueuePaddleEvent(completed);

    const upsert = state.calls.find((call) => call.method === 'upsert')!;
    const { payload } = upsert.args[0] as { payload: PaddleEventJson };
    expect(payload).toEqual({
      ...completed,
      data: {
        ...completed.data,
        payments: [
          { ...attempt, method_details: null },
          { ...attempt, payment_attempt_id: 'pay_2', method_details: null },
        ],
      },
    });
    expect(JSON.stringify(payload)).not.toMatch(/4242|Ada Lovelace|paypal/);
    // The stored notification still parses as the worker parses it.
    expect(Webhooks.fromJson(payload as unknown as Parameters<typeof Webhooks.fromJson>[0])).toMatchObject({
      data: { payments: [{ paymentAttemptId: 'pay_1', methodDetails: null }, { methodDetails: null }] },
    });
  });

  it('drops a second delivery of the same notification', async () => {
    state.jobs = new Set();

    await expect(enqueuePaddleEvent(subscriptionCreated)).resolves.toBe(true);
    await expect(enqueuePaddleEvent(subscriptionCreated)).resolves.toBe(false);
    expect([...state.jobs]).toEqual(['ntf_1']);
  });

  it('stores a replay of an event already stored as a new job', async () => {
    state.jobs = new Set();

    await expect(enqueuePaddleEvent(subscriptionCreated)).resolves.toBe(true);
    await expect(enqueuePaddleEvent(replay)).resolves.toBe(true);
    expect([...state.jobs]).toEqual(['ntf_1', 'ntf_2']);
  });
});

describe('deleteDoneJobsBefore', () => {
  it('deletes the jobs done before a time and says how many, leaving pending and failed ones', async () => {
    state.inserted = [{}, {}];

    await expect(deleteDoneJobsBefore(new Date('2026-10-01T04:00:00Z'))).resolves.toBe(2);
    expect(state.calls.map(({ method, args }) => [method, args])).toEqual([
      ['delete', [{ count: 'exact' }]],
      ['eq', ['status', 'done']],
      ['lt', ['processed_at', '2026-10-01T04:00:00.000Z']],
    ]);
  });
});

describe('enqueueReconcileJobs', () => {
  const NOW = new Date('2026-10-31T04:00:00Z');
  const queued = () => state.calls.filter((call) => call.table === 'rpc:enqueue_reconcile_jobs');

  it('queues every customer as of the run, in one call, beyond the API row limit', async () => {
    const customers = Array.from({ length: 2500 }, (_, index) => `ctm_${String(index).padStart(4, '0')}`);

    await enqueueReconcileJobs(customers, NOW);

    expect(queued()).toHaveLength(1);
    expect(queued()[0].args).toEqual([{ p_customer_ids: customers, p_occurred_at: '2026-10-31T04:00:00.000Z' }]);
  });

  it('writes nothing when there is no one to reconcile', async () => {
    await enqueueReconcileJobs([], NOW);

    expect(state.calls).toEqual([]);
  });
});

describe('claimJobs', () => {
  function row(overrides: Partial<Tables<'customer_jobs'>>): Tables<'customer_jobs'> {
    return {
      id: 'job',
      kind: 'reconcile',
      customer_id: 'ctm_1',
      occurred_at: '2026-10-31T04:00:00+00:00',
      event_type: null,
      payload: null,
      status: 'pending',
      attempts: 1,
      next_attempt_at: '2026-10-31T04:00:00+00:00',
      locked_until: '2026-10-31T04:02:00+00:00',
      last_error: null,
      created_at: '2026-10-31T04:00:00+00:00',
      processed_at: null,
      ...overrides,
    };
  }

  it('claims the due jobs, each as its kind', async () => {
    state.claimed = [
      row({ id: 'ntf_1', kind: 'paddle_event', event_type: 'subscription.created', payload: subscriptionCreated }),
      row({ id: 'ntf_2', kind: 'paddle_event', customer_id: null, event_type: 'product.created', payload: {} }),
      row({ id: 'reconcile_ctm_2', customer_id: 'ctm_2', attempts: 3 }),
    ];

    await expect(claimJobs(5, 120)).resolves.toEqual([
      { id: 'ntf_1', attempts: 1, kind: 'paddle_event', customerId: 'ctm_1', event: subscriptionCreated },
      { id: 'ntf_2', attempts: 1, kind: 'paddle_event', customerId: null, event: {} },
      { id: 'reconcile_ctm_2', attempts: 3, kind: 'reconcile', customerId: 'ctm_2' },
    ]);
    expect(state.calls).toContainEqual({
      table: 'rpc:claim_customer_jobs',
      method: 'rpc',
      args: [{ p_limit: 5, p_lock_seconds: 120 }],
    });
  });

  it('fails on a job of a kind it does not know, rather than skip it', async () => {
    state.claimed = [row({ id: 'job_new', kind: 'lease' })];

    await expect(claimJobs(5, 120)).rejects.toThrow('Job job_new is of an unknown kind: lease');
  });
});

describe('retryJob', () => {
  const job: Job = { id: 'ntf_1', attempts: 1, kind: 'paddle_event', customerId: 'ctm_1', event: subscriptionCreated };
  const now = new Date('2026-09-28T10:00:00Z');

  it('schedules another attempt with backoff', async () => {
    await expect(retryJob({ ...job, attempts: 3 }, new Error('customer missing'), now)).resolves.toBe('retrying');
    expect(state.calls).toContainEqual({
      table: 'customer_jobs',
      method: 'update',
      args: [
        {
          status: 'pending',
          next_attempt_at: '2026-09-28T10:04:00.000Z',
          locked_until: null,
          last_error: 'customer missing',
        },
      ],
    });
    expect(state.calls).toContainEqual({ table: 'customer_jobs', method: 'eq', args: ['id', 'ntf_1'] });
  });

  it('gives up after the last attempt', async () => {
    await expect(retryJob({ ...job, attempts: MAX_ATTEMPTS }, new Error('still broken'), now)).resolves.toBe('failed');
    expect(state.calls).toContainEqual(
      expect.objectContaining({ method: 'update', args: [expect.objectContaining({ status: 'failed' })] }),
    );
  });
});

describe('countPendingJobsBefore', () => {
  it('counts the jobs of a kind stored before the cutoff that are still waiting', async () => {
    await countPendingJobsBefore('paddle_event', new Date('2026-09-28T10:00:00Z'));

    const filters = state.calls.filter(({ method }) => ['eq', 'lt'].includes(method)).map(({ args }) => args);
    expect(filters).toEqual([
      ['kind', 'paddle_event'],
      ['status', 'pending'],
      ['created_at', '2026-09-28T10:00:00.000Z'],
    ]);
  });
});
