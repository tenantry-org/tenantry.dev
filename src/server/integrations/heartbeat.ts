import 'server-only';

/** How long a heartbeat may take, so a monitor that does not answer never holds up the run that succeeded. */
const TIMEOUT_MS = 5_000;

/**
 * Tells a heartbeat monitor that a scheduled run succeeded, by requesting its URL (null: none is configured). A monitor
 * that hears nothing for longer than the schedule alerts the operator, by a way that depends on neither the site, its
 * scheduler nor its email. Never throws: a heartbeat that is lost makes the monitor alert, as it should.
 */
export async function sendHeartbeat(url: string | null): Promise<void> {
  if (!url) return;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) console.error(`Heartbeat: the monitor answered ${response.status}.`);
  } catch (error) {
    console.error('Heartbeat: the monitor could not be reached:', error);
  }
}
