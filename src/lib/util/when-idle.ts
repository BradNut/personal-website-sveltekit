/**
 * Runs `callback` once the browser is idle, or after `timeout` ms at the latest, and returns a function that
 * cancels it. Browsers without requestIdleCallback (Safari) run it on the next task instead.
 */
export function whenIdle(callback: () => void, timeout: number): () => void {
  if ('requestIdleCallback' in globalThis) {
    const id = requestIdleCallback(callback, { timeout });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(callback);
  return () => clearTimeout(id);
}
