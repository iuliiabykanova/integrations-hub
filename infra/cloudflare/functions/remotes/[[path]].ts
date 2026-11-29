import { serveRemoteFile } from '../../src/releases.ts';

interface Env {
  RELEASES: KVNamespace;
}

// /remotes/<name>/<version>/<file>: a published remote version, from KV (src/releases.ts).
export const onRequestGet: PagesFunction<Env, 'path'> = ({ params, env }) =>
  serveRemoteFile([params.path].flat().join('/'), env.RELEASES);
