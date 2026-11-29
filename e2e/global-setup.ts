// webServer only waits for the shell (:3000). In dev the remotes and the API are separate
// servers that may still be compiling; wait for them too, so the first test does not race them.
// Not needed for E2E_BASE_URL: one origin serves everything there.

const devServers = [
  'http://localhost:3001/mf-manifest.json', // catalog (Vite)
  'http://localhost:3002/mf-manifest.json', // developer portal (Webpack)
  'http://localhost:3003/api/health', // mock API
];
const TIMEOUT_MS = 120_000;

async function waitFor(url: string) {
  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${url} did not answer within ${TIMEOUT_MS / 1000} s`);
}

export default async function globalSetup() {
  if (process.env.E2E_BASE_URL) return;
  await Promise.all(devServers.map(waitFor));
}
