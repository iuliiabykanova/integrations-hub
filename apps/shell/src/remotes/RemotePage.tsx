import type { ComponentType } from 'react';
import { useLoaderData } from 'react-router';

/**
 * Loader data of a remote route. The component is wrapped in an object: `useLoaderData<T>`
 * treats a function type as the loader itself, and a component is a function.
 */
export interface RemotePageData {
  Page: ComponentType;
}

/** Renders the remote component that the route's loader fetched (see `remoteRoute`). */
export function RemotePage() {
  const { Page } = useLoaderData<RemotePageData>();
  return <Page />;
}
