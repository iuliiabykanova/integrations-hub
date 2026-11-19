import { registerRemotes } from '@module-federation/enhanced/runtime';
import i18n from '../i18n';
import { RemoteLoadError } from './RemoteLoadError';

// Remotes are not known at build time. The shell reads them from registry.json at runtime,
// so a remote can be redeployed or rolled back by editing one file, without a shell release.
const REGISTRY_URL = '/registry.json';

export interface RemoteDefinition {
  /** Federation name of the remote, the first segment of a remote module id. */
  name: string;
  /** URL of the remote's mf-manifest.json (or remoteEntry.js). */
  entry: string;
}

interface RemoteRegistry {
  remotes: RemoteDefinition[];
}

function isRemoteDefinition(value: unknown): value is RemoteDefinition {
  if (typeof value !== 'object' || value === null) return false;
  const { name, entry } = value as Record<string, unknown>;
  return typeof name === 'string' && name !== '' && typeof entry === 'string' && entry !== '';
}

function isRemoteRegistry(value: unknown): value is RemoteRegistry {
  if (typeof value !== 'object' || value === null) return false;
  const { remotes } = value as Record<string, unknown>;
  return Array.isArray(remotes) && remotes.every(isRemoteDefinition);
}

async function fetchRegistry(): Promise<RemoteRegistry> {
  const response = await fetch(REGISTRY_URL, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(i18n.t('errors.registryRequest', { status: response.status }));
  }
  const data: unknown = await response.json();
  if (!isRemoteRegistry(data)) {
    // A broken registry is a deploy mistake: retrying the same file cannot fix it.
    throw new RemoteLoadError(i18n.t('errors.registryInvalid'), 'invalid');
  }
  return data;
}

let registration: Promise<void> | undefined;

/**
 * Fetch registry.json and register its remotes with the MF runtime. Runs once per page load;
 * callers share the same promise. A failed attempt is forgotten, so the next call retries.
 */
export function ensureRemotesRegistered(): Promise<void> {
  registration ??= fetchRegistry()
    .then(({ remotes }) => registerRemotes(remotes))
    .catch((error: unknown) => {
      registration = undefined;
      throw error;
    });
  return registration;
}
