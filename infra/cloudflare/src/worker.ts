import { notFound } from './http.ts';
import { serveRegistry, serveRemoteFile } from './releases.ts';

// The demo's Worker. Static assets (the shell) are served by Cloudflare without running it;
// wrangler.toml's run_worker_first sends only these paths here, all on the shell's origin:
//   /api/*           the demo implementation of the mock API, in one Durable Object (demoApi.ts)
//   /registry.json   which remote versions are live (releases.ts)
//   /remotes/*       files of published remote versions (releases.ts)

// The Durable Object class must be exported by the Worker's main module.
export { DemoApi } from './demoApi.ts';

export interface Env {
  RELEASES: KVNamespace;
  API: DurableObjectNamespace;
  /** The deployed commit (wrangler deploy --var), reported by /api/health. */
  GIT_COMMIT?: string;
}

/** The one instance that holds the demo's API keys (any fixed name would do). */
export const API_INSTANCE = 'demo';

const isRead = (method: string) => method === 'GET' || method === 'HEAD';

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith('/api/')) {
      return env.API.get(env.API.idFromName(API_INSTANCE)).fetch(request);
    }

    if (pathname === '/registry.json' && isRead(request.method)) {
      return serveRegistry(env.RELEASES);
    }
    if (pathname.startsWith('/remotes/') && isRead(request.method)) {
      return serveRemoteFile(pathname.slice('/remotes/'.length), env.RELEASES);
    }

    // Only reached if run_worker_first and this router disagree, or for writes to static paths.
    return notFound();
  },
} satisfies ExportedHandler<Env>;
