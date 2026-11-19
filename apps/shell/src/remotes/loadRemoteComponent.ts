import { loadRemote } from '@module-federation/enhanced/runtime';
import type { ComponentType } from 'react';
import i18n from '../i18n';
import { ensureRemotesRegistered } from './registry';
import { isRetryableRemoteError, RemoteLoadError } from './RemoteLoadError';
import { withRetry, withTimeout } from './resilience';

// Loading policy for every remote. Worst case before the fallback UI appears:
// 3 attempts × 8 s + 0.5 s + 1.5 s of pauses ≈ 26 s. Most failures (server down, 404) fail
// fast and only cost the pauses.
const ATTEMPT_TIMEOUT_MS = 8000;
const RETRY_DELAYS_MS = [500, 1500] as const;

/** Shape of an exposed page: a module whose default export is a React component. */
interface RemoteComponentModule {
  default: ComponentType;
}

async function loadOnce(id: string): Promise<ComponentType> {
  try {
    await ensureRemotesRegistered();
    const module = await loadRemote<RemoteComponentModule>(id);
    if (!module || typeof module.default !== 'function') {
      throw new RemoteLoadError(i18n.t('errors.remoteInvalid', { id }), 'invalid', id);
    }
    return module.default;
  } catch (error) {
    if (error instanceof RemoteLoadError) throw error;
    // MF runtime and fetch errors: the remote is down, not deployed or unreachable.
    throw new RemoteLoadError(i18n.t('errors.remoteUnavailable', { id }), 'unavailable', id, {
      cause: error,
    });
  }
}

/**
 * Load a component exposed by a remote, e.g. `catalog/CatalogPage`, registering the remotes
 * from registry.json first. Returns it in the shape react-router's `lazy` route option expects.
 * Each attempt is limited by a timeout; temporary failures are retried with a growing pause.
 * What finally fails is a `RemoteLoadError`, shown by the route's error boundary.
 */
export async function loadRemoteComponent(id: string): Promise<{ Component: ComponentType }> {
  const Component = await withRetry(
    () =>
      withTimeout(
        loadOnce(id),
        ATTEMPT_TIMEOUT_MS,
        () =>
          new RemoteLoadError(
            i18n.t('errors.remoteTimeout', { id, seconds: ATTEMPT_TIMEOUT_MS / 1000 }),
            'timeout',
            id,
          ),
      ),
    {
      retries: RETRY_DELAYS_MS.length,
      delayMs: (retry) => RETRY_DELAYS_MS[retry - 1] ?? 0,
      shouldRetry: isRetryableRemoteError,
    },
  );
  return { Component };
}
