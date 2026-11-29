import { serveRegistry } from '../src/releases.ts';

interface Env {
  RELEASES: KVNamespace;
}

// /registry.json: which remote versions are live, from KV (src/releases.ts).
export const onRequestGet: PagesFunction<Env> = ({ env }) => serveRegistry(env.RELEASES);
