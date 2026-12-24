import { describe, expect, it, vi } from 'vitest';
import { type ReconcileDeps, reconcileEntitlements } from './reconcile-entitlements';

const NOW = new Date('2026-10-31T04:00:00Z');

function fakeDeps(customers: string[]) {
  return {
    // customers_to_reconcile is tested against the database in supabase/tests/database/reconcile.test.sql.
    customersToReconcile: vi.fn<ReconcileDeps['customersToReconcile']>(async () => customers),
    enqueueReconcileJobs: vi.fn<ReconcileDeps['enqueueReconcileJobs']>(async () => undefined),
    processJobs: vi.fn<ReconcileDeps['processJobs']>(async () => ({ processed: 3, retrying: 0, failed: 0 })),
    deleteFeedDownloadsBefore: vi.fn<ReconcileDeps['deleteFeedDownloadsBefore']>(async () => 2),
    deleteDoneJobsBefore: vi.fn<ReconcileDeps['deleteDoneJobsBefore']>(async () => 5),
    countPendingJobsBefore: vi.fn<ReconcileDeps['countPendingJobsBefore']>(async () => 0),
    alertOperator: vi.fn<ReconcileDeps['alertOperator']>(async () => undefined),
  } satisfies ReconcileDeps;
}

describe('reconcileEntitlements', () => {
  it('queues one reconcile job per customer who is entitled, linked or licensed, then runs the due jobs', async () => {
    const deps = fakeDeps(['ctm_entitled', 'ctm_linked', 'ctm_revoked_by_mistake']);

    await expect(reconcileEntitlements({ now: NOW, budgetMs: 45_000 }, deps)).resolves.toEqual({
      customers: 3,
      jobs: { processed: 3, retrying: 0, failed: 0 },
      feedDownloadsDeleted: 2,
      doneJobsDeleted: 5,
      lateJobs: 0,
    });
    expect(deps.alertOperator).not.toHaveBeenCalled();

    expect(deps.enqueueReconcileJobs).toHaveBeenCalledExactlyOnceWith(
      ['ctm_entitled', 'ctm_linked', 'ctm_revoked_by_mistake'],
      NOW,
    );
    // The time budget counts from the start of the run, not of the drain.
    expect(deps.processJobs).toHaveBeenCalledWith({ deadline: NOW.getTime() + 45_000 });
    expect(deps.enqueueReconcileJobs.mock.invocationCallOrder[0]).toBeLessThan(
      deps.processJobs.mock.invocationCallOrder[0],
    );
  });

  it('deletes the feed download records older than 90 days before the jobs, which can run to the time limit', async () => {
    const deps = fakeDeps([]);

    await reconcileEntitlements({ now: NOW }, deps);

    expect(deps.deleteFeedDownloadsBefore).toHaveBeenCalledExactlyOnceWith(new Date('2026-08-02T04:00:00Z'));
    expect(deps.deleteFeedDownloadsBefore.mock.invocationCallOrder[0]).toBeLessThan(
      deps.processJobs.mock.invocationCallOrder[0],
    );
  });

  it('deletes the customer jobs done more than 30 days ago, before the jobs run', async () => {
    const deps = fakeDeps([]);

    await reconcileEntitlements({ now: NOW }, deps);

    expect(deps.deleteDoneJobsBefore).toHaveBeenCalledExactlyOnceWith(new Date('2026-10-01T04:00:00Z'));
    expect(deps.deleteDoneJobsBefore.mock.invocationCallOrder[0]).toBeLessThan(
      deps.processJobs.mock.invocationCallOrder[0],
    );
  });

  it('still deletes the old download records and runs the jobs when deleting old jobs fails', async () => {
    const deps = fakeDeps(['ctm_entitled']);
    deps.deleteDoneJobsBefore.mockRejectedValue({ code: '57014', message: 'canceling statement due to timeout' });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(reconcileEntitlements({ now: NOW, budgetMs: 45_000 }, deps)).resolves.toMatchObject({
      feedDownloadsDeleted: 2,
      doneJobsDeleted: null,
    });

    expect(deps.processJobs).toHaveBeenCalledOnce();
    expect(deps.alertOperator).toHaveBeenCalledExactlyOnceWith(
      'Old customer jobs were not deleted',
      expect.stringContaining('the customer jobs done more than 30 days ago failed: canceling statement'),
    );
  });

  it('still queues and runs the jobs when the deletion fails, and tells the operator', async () => {
    const deps = fakeDeps(['ctm_entitled']);
    deps.deleteFeedDownloadsBefore.mockRejectedValue({ code: '57014', message: 'canceling statement due to timeout' });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(reconcileEntitlements({ now: NOW, budgetMs: 45_000 }, deps)).resolves.toEqual({
      customers: 1,
      jobs: { processed: 3, retrying: 0, failed: 0 },
      feedDownloadsDeleted: null,
      doneJobsDeleted: 5,
      lateJobs: 0,
    });

    expect(deps.enqueueReconcileJobs).toHaveBeenCalledExactlyOnceWith(['ctm_entitled'], NOW);
    expect(deps.processJobs).toHaveBeenCalledOnce();
    expect(deps.alertOperator).toHaveBeenCalledExactlyOnceWith(
      'Old feed download records were not deleted',
      expect.stringContaining('canceling statement due to timeout'),
    );
  });

  it('alerts when events have waited more than an hour, or reconciles more than two days, after the run', async () => {
    const deps = fakeDeps([]);
    deps.countPendingJobsBefore.mockImplementation(async (kind) => (kind === 'paddle_event' ? 1 : 4));

    await expect(reconcileEntitlements({ now: NOW }, deps)).resolves.toMatchObject({ lateJobs: 5 });

    expect(deps.countPendingJobsBefore.mock.calls).toEqual([
      ['paddle_event', new Date('2026-10-31T03:00:00Z')],
      ['reconcile', new Date('2026-10-29T04:00:00Z')],
    ]);
    expect(deps.processJobs.mock.invocationCallOrder[0]).toBeLessThan(
      deps.countPendingJobsBefore.mock.invocationCallOrder[0],
    );
    expect(deps.alertOperator).toHaveBeenCalledExactlyOnceWith(
      'Customer jobs are running late',
      expect.stringMatching(/1 Paddle event[\s\S]*4 reconcile/),
    );
  });

  it('does not fail the run when the late jobs cannot be counted', async () => {
    const deps = fakeDeps([]);
    deps.countPendingJobsBefore.mockRejectedValue(new Error('timeout'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(reconcileEntitlements({ now: NOW }, deps)).resolves.toMatchObject({ lateJobs: null });
  });

  it('still runs the due jobs when there is no one to reconcile', async () => {
    const deps = fakeDeps([]);

    await expect(reconcileEntitlements({ now: NOW }, deps)).resolves.toMatchObject({ customers: 0 });
    expect(deps.processJobs).toHaveBeenCalledOnce();
  });
});
