/**
 * Routes rendered by remotes: URL segment → exposed module. Shared by the router and by the
 * early requests in the entry, so this file must not import anything (see registryRequest.ts).
 */
export const REMOTE_PAGES = {
  catalog: 'catalog/CatalogPage',
  developer: 'developerPortal/DeveloperPortalPage',
} as const;

/**
 * Remote modules that start a page's API requests in parallel with loading the page
 * (`prefetchRemoteData`). The portal has none: its largest element is its own heading, which
 * does not wait for data (docs/measurements.md).
 */
export const REMOTE_PREFETCH = {
  catalog: 'catalog/prefetch',
} as const;

/** Federation name of the remote that renders this path, if any: `/catalog` → `catalog`. */
export function remoteNameForPath(pathname: string): string | undefined {
  const segment = pathname.split('/')[1];
  const page = Object.entries(REMOTE_PAGES).find(([path]) => path === segment)?.[1];
  return page?.split('/')[0];
}
