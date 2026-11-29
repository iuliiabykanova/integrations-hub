// Assert over HTTP which remote versions are live, as a browser would see them:
//   node infra/scripts/expect-live.mjs catalog=1.1.0 [developerPortal=1.0.0]
// Checks that /registry.json points at each version and that its manifest is served.
// Env: BASE_URL (default http://localhost:8080). Exits with 1 on a mismatch.

const base = (process.env.BASE_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const inActions = process.env.GITHUB_ACTIONS === 'true';
let failures = 0;

function fail(message) {
  failures += 1;
  console.log(`FAIL  ${message}`);
  if (inActions) console.log(`::error title=Deploy scenario::${message}`);
}

const response = await fetch(`${base}/registry.json`);
const { remotes = [] } = response.ok ? await response.json() : {};
if (!response.ok) fail(`/registry.json answered ${response.status}`);

for (const arg of process.argv.slice(2)) {
  const [name, version] = arg.split('=');
  const entry = remotes.find((r) => r.name === name)?.entry;
  if (!entry?.includes(`/${version}/`)) {
    fail(`${name} should be ${version}, registry has ${entry ?? '(none)'}`);
    continue;
  }
  const manifest = await fetch(base + entry);
  if (!manifest.ok) fail(`${name} ${version}: ${entry} answered ${manifest.status}`);
  else console.log(`ok    ${name} ${version} is live`);
}

process.exit(failures === 0 ? 0 : 1);
