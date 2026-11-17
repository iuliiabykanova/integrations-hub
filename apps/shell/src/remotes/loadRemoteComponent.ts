import { loadRemote } from '@module-federation/enhanced/runtime';
import type { ComponentType } from 'react';
import i18n from '../i18n';
import { ensureRemotesRegistered } from './registry';

/** Shape of an exposed page: a module whose default export is a React component. */
interface RemoteComponentModule {
  default: ComponentType;
}

/**
 * Load a component exposed by a remote, e.g. `catalog/CatalogPage`, registering the remotes
 * from registry.json first. Returns it in the shape react-router's `lazy` route option expects.
 * Failure handling (error boundary, timeout, retry, fallback UI) lives in the routes.
 */
export async function loadRemoteComponent(id: string): Promise<{ Component: ComponentType }> {
  await ensureRemotesRegistered();
  const module = await loadRemote<RemoteComponentModule>(id);
  if (!module || typeof module.default !== 'function') {
    throw new Error(i18n.t('errors.remoteInvalid', { id }));
  }
  return { Component: module.default };
}
