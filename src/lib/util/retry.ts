type RetryOptions = {
  /** Return false to stop retrying and rethrow immediately (e.g. timeouts or 4xx responses). */
  shouldRetry?: (error: unknown) => boolean;
  /** Bounds the whole run: once aborted, no attempt follows and a backoff in progress ends with the abort reason. */
  signal?: AbortSignal;
};

function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
}

/** Waits `ms`, rejecting with the abort reason as soon as `signal` aborts. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Retry helper with exponential backoff
 * Retries a function up to maxRetries times with exponential delay between attempts
 */
export async function retryWithBackoff<T>(fn: () => Promise<T>, maxRetries = 3, baseDelay = 500, options: RetryOptions = {}): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt === maxRetries || options.signal?.aborted || options.shouldRetry?.(error) === false) {
        throw lastError;
      }

      // Exponential backoff: 500ms, 1s, 2s
      const delay = baseDelay * 2 ** attempt;
      console.log(`Attempt ${attempt + 1} failed (${describeError(error)}), retrying in ${delay}ms...`);
      await wait(delay, options.signal);
    }
  }

  throw lastError;
}
