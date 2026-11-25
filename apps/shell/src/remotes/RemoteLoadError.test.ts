import { describe, expect, it } from 'vitest';
import { isRetryableRemoteError, RemoteLoadError } from './RemoteLoadError';

describe('isRetryableRemoteError', () => {
  it.each(['timeout', 'unavailable'] as const)('retries a %s error', (reason) => {
    expect(isRetryableRemoteError(new RemoteLoadError('x', reason, 'catalog/Page'))).toBe(true);
  });

  it('does not retry a broken contract', () => {
    expect(isRetryableRemoteError(new RemoteLoadError('x', 'invalid', 'catalog/Page'))).toBe(false);
  });

  it('retries an unknown error: it may be temporary', () => {
    expect(isRetryableRemoteError(new Error('network'))).toBe(true);
  });
});

describe('RemoteLoadError', () => {
  it('keeps the reason, the remote id and the original error', () => {
    const cause = new Error('fetch failed');
    const error = new RemoteLoadError('x', 'unavailable', 'catalog/Page', { cause });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('RemoteLoadError');
    expect(error.reason).toBe('unavailable');
    expect(error.remoteId).toBe('catalog/Page');
    expect(error.cause).toBe(cause);
  });
});
