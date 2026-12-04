import { loadRemoteComponent } from './loadRemoteComponent';
import { prefetchRemoteData } from './prefetchRemoteData';
import { RemoteErrorBoundary } from './RemoteErrorBoundary';
import { RemotePage, type RemotePageData } from './RemotePage';

/**
 * Route options for a page served by a remote, e.g. `{ path: 'catalog', ...remoteRoute(id) }`.
 *
 * The remote is fetched by the route's `loader` (timeout and retries included) and rendered by
 * `RemotePage`. A loader, not `lazy`: react-router renders the error boundary of a route
 * whose loader failed, but a route whose `lazy` failed keeps its `lazy` and is cut from
 * rendering, boundary included (react-router 8.5.1, `_renderMatches`). Any failure, loading
 * or rendering, stays in this route; the shell layout keeps working.
 *
 * `prefetch`: a module of the same remote that starts the page's API requests
 * (`prefetchRemoteData`), loaded in parallel with the page.
 */
export function remoteRoute(id: string, { prefetch }: { prefetch?: string } = {}) {
  return {
    loader: async (): Promise<RemotePageData> => {
      if (prefetch) prefetchRemoteData(prefetch);
      return { Page: await loadRemoteComponent(id) };
    },
    Component: RemotePage,
    ErrorBoundary: RemoteErrorBoundary,
    // Once loaded, the remote is not fetched again on search param changes or revalidations.
    // After a failure there is no loader data, and react-router reloads it regardless of this.
    shouldRevalidate: () => false,
  };
}
