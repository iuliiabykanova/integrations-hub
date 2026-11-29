import { buildApp } from './app.ts';

// Entry point: `pnpm --filter @integrations-hub/mock-api dev` (restarts on changes) or `start`.
// Browsers do not call this port directly: each app's dev server proxies /api here, as nginx
// will in production, so the API is always same-origin and needs no CORS.

const port = Number(process.env.PORT ?? 3003);
// Loopback by default: in dev only the local proxies call it. The container sets HOST=0.0.0.0,
// so nginx in another container can reach it; the port is still not published to the host.
const host = process.env.HOST ?? '127.0.0.1';
const delayMs = Number(process.env.MOCK_DELAY_MS ?? 0);

// Render sets RENDER_GIT_COMMIT for services built from a repository; GIT_COMMIT for others.
const commit = process.env.RENDER_GIT_COMMIT ?? process.env.GIT_COMMIT;

const app = buildApp({ logger: true, delayMs, commit });

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
