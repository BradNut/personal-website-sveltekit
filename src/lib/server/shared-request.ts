/** How long to stop calling a source after a failure, so a dead upstream can't stall every page. */
const COOLDOWN_MS = 5 * 60 * 1000;

/**
 * Wraps a request to an external data source (Wallabag, Bandcamp, Jelu) so that overlapping callers share one
 * in-flight call and a failure starts a cool-down. While cooling down it resolves to `null` without calling the source.
 */
export function createSharedRequest<T>(source: string, request: () => Promise<T>): () => Promise<T | null> {
  let pending: Promise<T> | null = null;
  let unavailableUntil = 0;

  async function requestOrCoolDown(): Promise<T> {
    try {
      return await request();
    } catch (error) {
      unavailableUntil = Date.now() + COOLDOWN_MS;
      console.warn(`${source} unavailable; skipping requests for ${COOLDOWN_MS / 1000}s`);
      throw error;
    }
  }

  return async () => {
    if (Date.now() < unavailableUntil) return null;

    pending ??= requestOrCoolDown().finally(() => {
      pending = null;
    });
    return pending;
  };
}
