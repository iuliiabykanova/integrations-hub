import { IMMUTABLE, SECURITY_HEADERS, json, notFound } from './http.ts';

// Remote versions and the registry, served by the Worker from Workers KV: the Cloudflare
// counterpart of the "remotes" and "registry" volumes behind nginx
// (docs/adr/0001-versioned-remote-releases.md).
//   remotes/<name>/<version>/<file>   one KV entry per file, content type in its metadata
//   registry.json                     which version of each remote is live
//   switched-away/<name>/<version>    not served: versions the automatic release must not bring
//                                     back (infra/cloudflare/scripts/switch.sh, ADR 0006)

type Releases = Pick<KVNamespace, 'get' | 'getWithMetadata'>;

export interface FileMetadata {
  contentType?: string;
}

const SEGMENT = /^[\w.-]+$/;
// A published file never changes, so the edge may keep it for a day instead of KV's default 60 s.
const FILE_CACHE_TTL_S = 86_400;

/** GET /remotes/<path>: a file of a published remote version, cached for a year. */
export async function serveRemoteFile(path: string, releases: Releases): Promise<Response> {
  const segments = path.split('/');
  // <name>/<version>/<file...>, no empty, "." or ".." segments.
  if (segments.length < 3 || segments.some((s) => !SEGMENT.test(s) || s === '.' || s === '..')) {
    return notFound();
  }
  const { value, metadata } = await releases.getWithMetadata<FileMetadata>(`remotes/${path}`, {
    type: 'arrayBuffer',
    cacheTtl: FILE_CACHE_TTL_S,
  });
  // A real 404, never the shell's index.html: the MF runtime must see an unavailable remote.
  if (value === null) return notFound();
  return new Response(value, {
    headers: {
      'Content-Type': metadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': IMMUTABLE,
      ...SECURITY_HEADERS,
    },
  });
}

/** GET /registry.json: never cached by browsers; a 404 until the first release goes live. */
export async function serveRegistry(releases: Releases): Promise<Response> {
  // No cacheTtl: KV's default edge cache (60 s) is the shortest there is. A switch of versions
  // therefore takes up to about a minute to reach every location.
  const registry = await releases.get('registry.json', 'json');
  if (registry === null) return notFound();
  return json(registry);
}
