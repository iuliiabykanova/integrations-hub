import { buildApp } from './app.ts';

// Entry point: `pnpm --filter @integrations-hub/mock-api dev` (restarts on changes) or `start`.
// Browsers do not call this port directly: each app's dev server proxies /api here, as nginx
// will in production, so the API is always same-origin and needs no CORS.

const port = Number(process.env.PORT ?? 3003);
const delayMs = Number(process.env.MOCK_DELAY_MS ?? 0);

const app = buildApp({ logger: true, delayMs });

try {
  await app.listen({ port, host: '127.0.0.1' });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
