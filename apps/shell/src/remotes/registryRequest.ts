import { remoteNameForPath } from './remotePages';

// Runs in the entry chunk, before the Module Federation async boundary: no shared dependencies
// (react, i18next) may be imported here, directly or indirectly.

const REGISTRY_URL = '/registry.json';

let early: Promise<Response> | undefined;

const request = () => fetch(REGISTRY_URL, { cache: 'no-store' });

/** The registry response: the one requested early if it is still unused, else a new request. */
export function requestRegistry(): Promise<Response> {
  const response = early ?? request();
  // Used once: a retry after a failure must go to the network again.
  early = undefined;
  return response;
}

/** Put the remote's manifest into the HTTP cache, where the MF runtime will find it. */
async function warmManifest(response: Response, remoteName: string): Promise<void> {
  if (!response.ok) return;
  // Not validated here (registry.ts does that): anything unexpected ends up in the catch below.
  const { remotes } = (await response.json()) as {
    remotes: Array<{ name: string; entry: string }>;
  };
  const entry = remotes.find(({ name }) => name === remoteName)?.entry;
  if (entry?.endsWith('.json')) await fetch(entry);
}

/**
 * On a deep link to a remote's route, request registry.json and the remote's manifest while the
 * shell's own chunks are still loading, instead of after them. Both are about 1 KB, so they
 * barely compete with the shell for bandwidth; the remote's code would, so it is not preloaded.
 * Other routes do nothing: the registry is read when a remote is first visited, to be fresh.
 *
 * Only an optimisation: failures are ignored here and handled by the regular loading path.
 */
export function startEarlyRequests(pathname: string): void {
  const remoteName = remoteNameForPath(pathname);
  if (!remoteName) return;
  early = request();
  early
    .then((response) => warmManifest(response.clone(), remoteName))
    .catch(() => {
      // See above: requestRegistry() hands the same failure to the regular path.
    });
}
