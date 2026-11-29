import { handleApi } from './api.ts';
import { notFound } from './http.ts';
import { serveRegistry, serveRemoteFile } from './releases.ts';

// The demo's Worker. Static assets (the shell) are served by Cloudflare without running it;
// wrangler.toml's run_worker_first sends only these paths here, all on the shell's origin:
//   /api/*           the demo implementation of the mock API (api.ts)
//   /registry.json   which remote versions are live (releases.ts)
//   /remotes/*       files of published remote versions (releases.ts)

export interface Env {
  RELEASES: KVNamespace;
}

const isRead = (method: string) => method === 'GET' || method === 'HEAD';

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname.startsWith('/api/')) return handleApi(request, env.RELEASES);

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
