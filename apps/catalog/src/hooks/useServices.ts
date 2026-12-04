import { useCallback, useEffect, useState } from 'react';
import { fetchServices } from '../api/fetchServices';
import type { CatalogService } from '../data/services';

export type ServicesState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'success'; services: CatalogService[] };

/**
 * The catalog's services from the API, with a `retry` for the error state.
 *
 * Plain fetch + state: the catalog makes one read-only request, which does not justify a data
 * library. The request is aborted when the page unmounts (or when StrictMode re-runs the
 * effect in dev), so a late response never updates a page that is gone. A prefetched response
 * (`catalog/prefetch`) cannot be aborted, so a result after the cleanup is ignored as well.
 */
export function useServices() {
  const [state, setState] = useState<ServicesState>({ status: 'loading' });
  // Bumped by retry() to run the effect again.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchServices(controller.signal).then(
      (services) => {
        if (controller.signal.aborted) return;
        setState({ status: 'success', services });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: 'error',
          error: error instanceof Error ? error : new Error(String(error)),
        });
      },
    );
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { state, retry };
}
