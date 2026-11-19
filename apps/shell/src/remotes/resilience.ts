// Generic helpers for loading something over an unreliable network. No React or Module
// Federation here, so the policy can be unit-tested and reused for any async operation.

/**
 * Reject with `createError()` if `promise` has not settled within `ms`. The original operation
 * is not cancelled: a remote entry that is still downloading stays in the MF runtime's cache,
 * so the next attempt picks it up instead of starting a second download.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  createError: () => Error,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(createError()), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export interface RetryOptions {
  /** How many times to try again after the first failure. */
  retries: number;
  /** Pause before retry number `retry` (1-based), in milliseconds. */
  delayMs: (retry: number) => number;
  /** Errors that retrying cannot fix (e.g. a broken contract) are thrown right away. */
  shouldRetry: (error: unknown) => boolean;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Run `attempt` until it succeeds, a non-retryable error occurs or the retries run out. */
export async function withRetry<T>(
  attempt: () => Promise<T>,
  { retries, delayMs, shouldRetry }: RetryOptions,
): Promise<T> {
  for (let retry = 0; ; retry += 1) {
    try {
      return await attempt();
    } catch (error) {
      if (retry >= retries || !shouldRetry(error)) throw error;
      await sleep(delayMs(retry + 1));
    }
  }
}
