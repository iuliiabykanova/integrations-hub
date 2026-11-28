import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withRetry, withTimeout } from './resilience';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const never = () => new Promise<never>(() => {});

describe('withTimeout', () => {
  it('resolves with the value when the promise settles in time', async () => {
    const result = withTimeout(Promise.resolve('ok'), 1000, () => new Error('timeout'));

    await expect(result).resolves.toBe('ok');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects with the given error exactly after the timeout', async () => {
    const result = withTimeout(never(), 1000, () => new Error('timeout'));
    const settled = vi.fn();
    result.catch(settled);

    await vi.advanceTimersByTimeAsync(999);
    expect(settled).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await expect(result).rejects.toThrow('timeout');
  });

  it('passes the rejection of the promise through and clears its timer', async () => {
    const result = withTimeout(Promise.reject(new Error('boom')), 1000, () => new Error('timeout'));

    await expect(result).rejects.toThrow('boom');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('withRetry', () => {
  const options = {
    retries: 2,
    delayMs: (retry: number) => retry * 100,
    shouldRetry: () => true,
  };

  it('retries after the configured pauses until an attempt succeeds', async () => {
    const attempt = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('first'))
      .mockRejectedValueOnce(new Error('second'))
      .mockResolvedValue('ok');

    const result = withRetry(attempt, options);
    await vi.advanceTimersByTimeAsync(0);
    expect(attempt).toHaveBeenCalledTimes(1);

    // Retry 1 waits delayMs(1) = 100 ms.
    await vi.advanceTimersByTimeAsync(99);
    expect(attempt).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempt).toHaveBeenCalledTimes(2);

    // Retry 2 waits delayMs(2) = 200 ms.
    await vi.advanceTimersByTimeAsync(199);
    expect(attempt).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);

    await expect(result).resolves.toBe('ok');
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it('throws the last error when the retries run out', async () => {
    const attempt = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('first'))
      .mockRejectedValueOnce(new Error('second'))
      .mockRejectedValueOnce(new Error('third'));

    const result = withRetry(attempt, options);
    const assertion = expect(result).rejects.toThrow('third');
    await vi.runAllTimersAsync();

    await assertion;
    expect(attempt).toHaveBeenCalledTimes(3);
  });

  it('does not retry an error that retrying cannot fix', async () => {
    const attempt = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('broken'));

    const result = withRetry(attempt, { ...options, shouldRetry: () => false });

    await expect(result).rejects.toThrow('broken');
    expect(attempt).toHaveBeenCalledTimes(1);
  });
});
