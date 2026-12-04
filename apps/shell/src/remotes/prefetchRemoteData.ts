import { loadRemote } from '@module-federation/enhanced/runtime';
import { ensureRemotesRegistered } from './registry';

/** Shape of a remote's prefetch module: its default export starts the page's requests. */
interface RemotePrefetchModule {
  default?: unknown;
}

/**
 * Let a remote start its page's API requests while the page itself is still loading, e.g.
 * `catalog/prefetch`. The module is tiny and has no shared dependencies, so it runs right after
 * the remote's entry, well before the page's code; the page then takes the started request
 * instead of making its own after it renders. What to request stays the remote's business.
 *
 * Only an optimisation: no timeout, no retries, and any failure (a remote version without the
 * module, an error inside it) is ignored. The page loads and fetches as it would without it.
 */
export function prefetchRemoteData(id: string): void {
  ensureRemotesRegistered()
    .then(() => loadRemote<RemotePrefetchModule>(id))
    .then((module) => {
      if (typeof module?.default === 'function') module.default();
    })
    .catch(() => {});
}
