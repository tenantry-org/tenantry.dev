import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendHeartbeat } from './heartbeat';

describe('sendHeartbeat', () => {
  const monitor = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', monitor);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    monitor.mockReset();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('requests the monitor, and nothing when none is configured', async () => {
    monitor.mockResolvedValue(new Response('OK'));

    await sendHeartbeat(null);
    await sendHeartbeat('https://beat.example/jobs');

    expect(monitor).toHaveBeenCalledExactlyOnceWith('https://beat.example/jobs', expect.anything());
    expect(console.error).not.toHaveBeenCalled();
  });

  it('never fails the run that succeeded, without printing the address', async () => {
    monitor.mockResolvedValueOnce(new Response('', { status: 404 })).mockRejectedValueOnce(new Error('timed out'));

    await sendHeartbeat('https://beat.example/secret');
    await sendHeartbeat('https://beat.example/secret');

    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('secret');
    expect(console.error).toHaveBeenCalledTimes(2);
  });
});
