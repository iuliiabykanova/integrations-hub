import { handleApi } from '../../src/api.ts';

interface Env {
  RELEASES: KVNamespace;
}

// /api/* on the demo's origin: the demo implementation of the mock API (src/api.ts).
export const onRequest: PagesFunction<Env> = ({ request, env }) => handleApi(request, env.RELEASES);
