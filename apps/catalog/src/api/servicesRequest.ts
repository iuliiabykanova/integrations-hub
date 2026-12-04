// The request for the catalog's services, with an optional head start. No imports on purpose:
// `catalog/prefetch` (src/exposes/prefetch.ts) runs this module before React and i18next are
// negotiated, so it must not depend on anything shared.

// A relative URL: on the shell's page it goes to the shell's origin, standalone to the
// catalog's own; both dev servers (and nginx in production) proxy /api to the API.
export const SERVICES_URL = '/api/services';

// A prefetched response is only used by a page that mounts soon after it; an older one (the user
// went elsewhere and came back later) could be out of date, so the page requests again.
export const PREFETCH_MAX_AGE_MS = 10_000;

let prefetched: { response: Promise<Response>; startedAt: number } | undefined;

/**
 * Start the request now, before the page's code has loaded. Called by the shell through
 * `catalog/prefetch` in parallel with loading the page; the page then takes this response
 * instead of starting its own request after it renders.
 */
export function prefetchServices(): void {
  const response = fetch(SERVICES_URL);
  // A failure is handed to the page as it is; here it must not become an unhandled rejection.
  response.catch(() => {});
  prefetched = { response, startedAt: Date.now() };
}

/**
 * The response for the page: the prefetched one if it is recent, otherwise a new request. A
 * prefetched response is used once; a retry always goes to the network. It cannot be aborted
 * through `signal`, so callers ignore a result that arrives after they gave up.
 */
export function requestServices(signal?: AbortSignal): Promise<Response> {
  const head = prefetched;
  prefetched = undefined;
  if (head && Date.now() - head.startedAt <= PREFETCH_MAX_AGE_MS) return head.response;
  return fetch(SERVICES_URL, { signal });
}
