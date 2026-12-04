// Smoke test of a running production setup:
//   node infra/scripts/smoke.mjs [base URL, default http://localhost:8080]
// SMOKE_TARGET=nginx (default: infra/compose.yaml) or workers (the Cloudflare demo,
// infra/cloudflare), for the two places where they differ on purpose, see `revalidated` and
// the missing-chunk check.
// Checks routing, cache headers and the API proxy over plain HTTP. In GitHub Actions every
// failed check is also printed as an ::error:: annotation. Exits with 1 if any check fails.

const base = (process.argv[2] ?? 'http://localhost:8080').replace(/\/$/, '');
const inActions = process.env.GITHUB_ACTIONS === 'true';
const IMMUTABLE = 'public, max-age=31536000, immutable';
const target = process.env.SMOKE_TARGET ?? 'nginx';
let failures = 0;

/**
 * The browser must revalidate the shell's entry points on every load. nginx says `no-cache`;
 * Workers static assets send their default `public, max-age=0, must-revalidate`. Same effect.
 */
const revalidated = (cacheControl) =>
  cacheControl === 'no-cache' ||
  (target === 'workers' && /max-age=0/.test(cacheControl) && /must-revalidate/.test(cacheControl));

function check(name, ok, detail = '') {
  if (ok) {
    console.log(`ok    ${name}`);
    return;
  }
  failures += 1;
  console.log(`FAIL  ${name}${detail ? `: ${detail}` : ''}`);
  if (inActions) console.log(`::error title=Smoke test::${name}${detail ? `: ${detail}` : ''}`);
}

async function get(path, headers = {}) {
  const response = await fetch(base + path, { headers, redirect: 'manual' });
  const body = await response.text();
  return { status: response.status, headers: response.headers, body };
}

const header = (r, name) => r.headers.get(name) ?? '(none)';
const isHtml = (r) => header(r, 'content-type').includes('text/html');

// The shell and its client-side routes.
for (const path of ['/', '/catalog', '/developer']) {
  const r = await get(path);
  check(
    `${path} serves the shell`,
    r.status === 200 && isHtml(r),
    `${r.status} ${header(r, 'content-type')}`,
  );
  check(
    `${path} is revalidated`,
    revalidated(header(r, 'cache-control')),
    header(r, 'cache-control'),
  );
}
const index = await get('/');
check('security headers are sent', header(index, 'x-content-type-options') === 'nosniff');

const main = await get('/main.js');
check(
  '/main.js (stable name) is revalidated',
  main.status === 200 && revalidated(header(main, 'cache-control')),
  `${main.status} ${header(main, 'cache-control')}`,
);

const shellManifest = await get('/mf-manifest.json');
const chunk = JSON.parse(shellManifest.body).shared?.[0]?.assets?.js?.sync?.[0];
const hashed = chunk ? await get(`/${chunk}`) : undefined;
check(
  `hashed shell chunk /${chunk} is immutable`,
  hashed?.status === 200 && header(hashed, 'cache-control') === IMMUTABLE,
  hashed && `${hashed.status} ${header(hashed, 'cache-control')}`,
);

const gzipped = chunk ? await get(`/${chunk}`, { 'Accept-Encoding': 'gzip' }) : undefined;
check(
  'JavaScript is gzipped',
  gzipped && header(gzipped, 'content-encoding') === 'gzip',
  gzipped && header(gzipped, 'content-encoding'),
);

// The registry and every remote it points to.
const registry = await get('/registry.json');
check(
  '/registry.json is never cached',
  header(registry, 'cache-control') === 'no-store',
  header(registry, 'cache-control'),
);
// Headers set in a location block replace the server-level ones (see infra/nginx/headers.conf).
check(
  '/registry.json keeps the security headers',
  header(registry, 'x-content-type-options') === 'nosniff',
);
check(
  '/registry.json needs no CORS (same origin)',
  !registry.headers.has('access-control-allow-origin'),
);

const { remotes = [] } = registry.status === 200 ? JSON.parse(registry.body) : {};
check('registry lists the remotes', remotes.length >= 2, JSON.stringify(remotes));
for (const { name, entry } of remotes) {
  check(
    `${name}: entry is a same-origin versioned path`,
    /^\/remotes\/[^/]+\/[^/]+\/mf-manifest\.json$/.test(entry),
    entry,
  );
  const manifest = await get(entry);
  check(
    `${name}: manifest is served and immutable`,
    manifest.status === 200 && header(manifest, 'cache-control') === IMMUTABLE,
    `${manifest.status} ${header(manifest, 'cache-control')}`,
  );
  if (manifest.status !== 200) continue;
  const { remoteEntry } = JSON.parse(manifest.body).metaData;
  const entryPath = entry.replace(/mf-manifest\.json$/, '') + remoteEntry.path + remoteEntry.name;
  const remoteEntryFile = await get(entryPath);
  check(
    `${name}: ${entryPath} is served and immutable`,
    remoteEntryFile.status === 200 &&
      header(remoteEntryFile, 'cache-control') === IMMUTABLE &&
      header(remoteEntryFile, 'content-type').includes('javascript'),
    `${remoteEntryFile.status} ${header(remoteEntryFile, 'content-type')}`,
  );
}

// Missing files must be real 404s, not the shell's index.html: the MF runtime has to see an
// unavailable remote, not try to parse HTML as a manifest.
const missingRemote = await get('/remotes/catalog/no-such-version/mf-manifest.json');
// nginx's own 404 page is HTML too; what matters is that it is not the shell (#root).
check(
  'a missing remote version is a 404, not the shell',
  missingRemote.status === 404 && !missingRemote.body.includes('id="root"'),
  `${missingRemote.status}`,
);
// A cached 404 would outlive the file's arrival: retries and reloads would never reach the
// server again (docs/pitfalls.md #26).
check(
  'a missing remote version is not cached',
  header(missingRemote, 'cache-control') === 'no-store',
  header(missingRemote, 'cache-control'),
);
// Workers' single-page-application mode answers every unknown static path with index.html;
// remote files above are served by the Worker and still get real 404s.
if (target !== 'workers') {
  const missingFile = await get('/chunks/no-such-chunk.0123456789abcdef0123.js');
  check(
    'a missing shell chunk is a 404, not cached',
    missingFile.status === 404 && header(missingFile, 'cache-control') === 'no-store',
    `${missingFile.status} ${header(missingFile, 'cache-control')}`,
  );
}

// The API through the same origin.
const health = await get('/api/health');
check(
  '/api/health through nginx',
  health.status === 200 && health.body.includes('"ok"'),
  `${health.status} ${health.body.slice(0, 80)}`,
);
const services = await get('/api/services');
check(
  '/api/services returns the catalog',
  services.status === 200 && JSON.parse(services.body).length > 0,
  `${services.status}`,
);

console.log(failures === 0 ? '\nall checks passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
