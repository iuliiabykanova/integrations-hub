// Measurements for docs/measurements.md: what sharing React and i18next through Module
// Federation saves, and how fast a remote route renders. Run from the repository root:
//   pnpm measure                 (both variants, local production builds)
//   DEMO_URL=https://... pnpm measure   (also LCP on the public demo)
//
// 1. Builds the shell and both remotes twice: "shared" (packages/mf-shared singletons, as in
//    production) and "none" (MF_SHARED=none: every app bundles its own copies).
// 2. Lays them out like production (/remotes/<name>/<version>/, registry.json) behind a small
//    gzip server; /api is the real mock API (buildApp().inject, no port).
// 3. Drives the installed Chrome with Playwright: JS bytes per step of a user journey, with a
//    cold cache; then LCP of deep links on a throttled connection, median of several runs.

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { chromium, type Browser, type Page } from '@playwright/test';
import { buildApp } from '../../apps/mock-api/src/app.ts';

const root = path.resolve(import.meta.dirname, '../..');
const PORT = 4173;
const BASE = `http://localhost:${PORT}`;
const RUNS = Number(process.env.RUNS ?? 5);
const VERSION = 'm1';

// "Slow 4G" as in Chrome DevTools, plus a 4x slower CPU: closer to a mid-range phone than a
// developer laptop, so that differences in bytes and work show up in the timings.
const NETWORK = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};
const CPU_SLOWDOWN = 4;

type Variant = 'shared' | 'none';

// --- build and lay out a variant ---------------------------------------------------------------

function build(variant: Variant): string {
  const env = { ...process.env, MF_SHARED: variant === 'none' ? 'none' : '' };
  const run = (cmd: string, extra: Record<string, string> = {}) =>
    execSync(cmd, { cwd: root, stdio: 'ignore', env: { ...env, ...extra } });
  run('pnpm --filter @integrations-hub/shell --filter @integrations-hub/developer-portal build');
  run('pnpm --filter @integrations-hub/catalog build', {
    CATALOG_BASE: `/remotes/catalog/${VERSION}/`,
  });

  const site = fs.mkdtempSync(path.join(os.tmpdir(), `measure-${variant}-`));
  fs.cpSync(path.join(root, 'apps/shell/dist'), site, { recursive: true });
  fs.cpSync(path.join(root, 'apps/catalog/dist'), path.join(site, 'remotes/catalog', VERSION), {
    recursive: true,
  });
  fs.cpSync(
    path.join(root, 'apps/developer-portal/dist'),
    path.join(site, 'remotes/developer-portal', VERSION),
    { recursive: true },
  );
  fs.writeFileSync(
    path.join(site, 'registry.json'),
    JSON.stringify({
      remotes: [
        { name: 'catalog', entry: `/remotes/catalog/${VERSION}/mf-manifest.json` },
        { name: 'developerPortal', entry: `/remotes/developer-portal/${VERSION}/mf-manifest.json` },
      ],
    }),
  );
  return site;
}

// --- a production-like server: static files with gzip, SPA fallback, /api ---------------------

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
};

/** The same caching rules as infra/nginx/default.conf. */
function cacheControl(pathname: string): string {
  if (pathname === '/registry.json') return 'no-store';
  return /^\/(remotes|chunks)\//.test(pathname)
    ? 'public, max-age=31536000, immutable'
    : 'no-cache';
}

function serve(site: string): Promise<http.Server> {
  const api = buildApp();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', BASE);
    if (url.pathname.startsWith('/api/')) {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const r = await api.inject({
        method: req.method as 'GET',
        url: url.pathname,
        payload: Buffer.concat(chunks),
        headers: { 'content-type': 'application/json' },
      });
      res.writeHead(r.statusCode, { 'Content-Type': 'application/json' });
      return res.end(r.body);
    }
    let file = path.join(site, path.normalize(url.pathname));
    const isFile = fs.existsSync(file) && fs.statSync(file).isFile();
    if (!isFile) {
      if (url.pathname.startsWith('/remotes/') || path.extname(url.pathname)) {
        res.writeHead(404);
        return res.end();
      }
      file = path.join(site, 'index.html');
    }
    const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
    // gzip like nginx (gzip_comp_level defaults to 1 in nginx; 6 is the common setting).
    const body = zlib.gzipSync(fs.readFileSync(file), { level: 6 });
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Encoding': 'gzip',
      'Cache-Control': cacheControl(url.pathname),
    });
    res.end(body);
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

// --- measurements -------------------------------------------------------------------------------

interface Transfer {
  url: string;
  type: string;
  encoded: number;
  decoded: number;
}

/** Every response of a page with its transferred (gzip) and decoded size, from the DevTools protocol. */
async function recordTransfers(page: Page) {
  const transfers: Transfer[] = [];
  const pending = new Map<string, { url: string; type: string }>();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  // Requests in flight, to wait for a quiet network after a client-side navigation (where
  // Playwright's "networkidle" load state does not apply: the page does not load again).
  const inFlight = new Set<string>();
  let lastChange = Date.now();
  cdp.on('Network.requestWillBeSent', (e) => {
    inFlight.add(e.requestId);
    lastChange = Date.now();
  });
  const done = (id: string) => {
    inFlight.delete(id);
    lastChange = Date.now();
  };
  cdp.on('Network.loadingFailed', (e) => done(e.requestId));
  cdp.on('Network.responseReceived', (e) =>
    pending.set(e.requestId, { url: e.response.url, type: e.type }),
  );
  cdp.on('Network.dataReceived', (e) => {
    const p = pending.get(e.requestId) as (Transfer & { decoded?: number }) | undefined;
    if (p) p.decoded = (p.decoded ?? 0) + e.dataLength;
  });
  cdp.on('Network.loadingFinished', (e) => {
    const p = pending.get(e.requestId) as (Transfer & { decoded?: number }) | undefined;
    if (p)
      transfers.push({
        url: p.url,
        type: p.type,
        encoded: e.encodedDataLength,
        decoded: p.decoded ?? 0,
      });
    done(e.requestId);
  });
  /** Resolves once no request has been in flight for `quietMs`. */
  const quiet = async (quietMs = 500) => {
    while (inFlight.size > 0 || Date.now() - lastChange < quietMs) {
      await new Promise((r) => setTimeout(r, 50));
    }
  };
  return { transfers, cdp, quiet };
}

const kb = (bytes: number) => Math.round(bytes / 102.4) / 10;

async function journeyBytes(browser: Browser) {
  const context = await browser.newContext({ locale: 'en-US' });
  const page = await context.newPage();
  const { transfers, quiet } = await recordTransfers(page);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) {
      errors.push(m.text().split('\n')[0] ?? '');
    }
  });
  page.on('pageerror', (e) => errors.push(e.message.split('\n')[0] ?? ''));

  const steps: Array<{
    step: string;
    jsKb: number;
    jsGzipKb: number;
    files: number;
    shown: string;
  }> = [];
  let seen = 0;
  // What the route shows: the remote's page, or the shell's fallback if the remote failed.
  const shown = () =>
    page.evaluate(
      () =>
        document.querySelector('[role=alert]')?.textContent?.slice(0, 60) ??
        document.querySelector('main h1')?.textContent ??
        '',
    );
  const mark = async (step: string) => {
    // Longer than the shell's retry pauses (0.5 s, 1.5 s), so a retry counts in its step.
    await quiet(2000);
    const js = transfers.slice(seen).filter((t) => t.type === 'Script');
    seen = transfers.length;
    steps.push({
      step,
      jsKb: kb(js.reduce((s, t) => s + t.decoded, 0)),
      jsGzipKb: kb(js.reduce((s, t) => s + t.encoded, 0)),
      files: js.length,
      shown: await shown(),
    });
  };
  // A route is done when its own page or the shell's fallback is on screen (up to 30 s:
  // the shell retries a failing remote). A selector per route, so that the previous page's
  // content does not count.
  const settled = (selector: string) =>
    page
      .locator(`${selector}, [role=alert]`)
      .first()
      .waitFor({ timeout: 30_000 })
      .catch(() => {});

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await mark('home (shell)');
  await page.getByRole('link', { name: 'Catalog' }).click();
  await settled('main article');
  await mark('→ /catalog');
  await page.getByRole('link', { name: 'Developers' }).click();
  await settled('main h1:text("Developer portal")');
  await mark('→ /developer');

  await context.close();
  return { steps, errors: [...new Set(errors)].slice(0, 5) };
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? NaN;
};

/** LCP and related timings of a deep link, cold cache, throttled; median of RUNS runs. */
async function deepLinkTimings(
  browser: Browser,
  base: string,
  route: string,
  ready: (page: Page) => Promise<void>,
) {
  const runs: Array<Record<string, number>> = [];
  for (let i = 0; i < RUNS; i++) {
    const context = await browser.newContext({ locale: 'en-US' });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const w = window as unknown as { __lcp: number };
      w.__lcp = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) w.__lcp = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', NETWORK);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });

    await page.goto(base + route);
    await ready(page);
    await page.waitForTimeout(500);
    const t = await page.evaluate(() => {
      const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      const end = (pattern: RegExp) =>
        Math.max(0, ...res.filter((r) => pattern.test(r.name)).map((r) => r.responseEnd));
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
      return {
        fcp,
        lcp: (window as unknown as { __lcp: number }).__lcp,
        registry: end(/registry\.json/),
        manifest: end(/remotes\/[^/]+\/[^/]+\/mf-manifest\.json/),
        remoteEntry: end(/remotes\/[^/]+\/[^/]+\/remoteEntry\.js/),
        api: end(/\/api\//),
      };
    });
    runs.push(t);
    await context.close();
  }
  return Object.fromEntries(
    Object.keys(runs[0]!).map((k) => [k, Math.round(median(runs.map((r) => r[k]!)))]),
  );
}

const readyCatalog = (page: Page) => page.getByRole('article').first().waitFor({ timeout: 60_000 });
const readyPortal = (page: Page) =>
  page.getByRole('heading', { level: 2 }).first().waitFor({ timeout: 60_000 });
const readyHome = (page: Page) =>
  page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 60_000 });

// --- run ------------------------------------------------------------------------------------------

const browser = await chromium.launch({ channel: 'chrome' });
const report: Record<string, unknown> = {
  date: new Date().toISOString(),
  runs: RUNS,
  network: 'Slow 4G (150 ms, 1.6 Mbit/s)',
  cpu: `${CPU_SLOWDOWN}x slower`,
};

for (const variant of ['shared', 'none'] as const) {
  process.stderr.write(`building "${variant}"…\n`);
  const site = build(variant);
  const server = await serve(site);
  process.stderr.write(`measuring "${variant}"…\n`);
  const bytes = await journeyBytes(browser);
  const timings =
    variant === 'shared'
      ? {
          home: await deepLinkTimings(browser, BASE, '/', readyHome),
          catalog: await deepLinkTimings(browser, BASE, '/catalog', readyCatalog),
          developer: await deepLinkTimings(browser, BASE, '/developer', readyPortal),
        }
      : undefined;
  report[variant] = { bytes, timings };
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(site, { recursive: true, force: true });
}

if (process.env.DEMO_URL) {
  process.stderr.write('measuring the public demo…\n');
  report.demo = {
    catalog: await deepLinkTimings(browser, process.env.DEMO_URL, '/catalog', readyCatalog),
    developer: await deepLinkTimings(browser, process.env.DEMO_URL, '/developer', readyPortal),
  };
}

await browser.close();
// Leave the working tree's builds as a normal `pnpm build` would.
execSync('pnpm build', { cwd: root, stdio: 'ignore' });
console.log(JSON.stringify(report, null, 2));
