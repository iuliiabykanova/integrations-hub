// Show or switch the live remote versions (docs/adr/0001-versioned-remote-releases.md):
//   node registry.mjs show
//   node registry.mjs set catalog=1.1.0 [developerPortal=0.4.1]
// Run by the `registry` compose service, which mounts the volumes at the default paths.
// Switching to a newer version is a deploy, switching back is a rollback; nginx serves the
// file with no-store, so the next page load uses it, without a restart.

import fs from 'node:fs';
import path from 'node:path';

const REMOTES_DIR = process.env.REMOTES_DIR ?? '/srv/remotes';
const REGISTRY_FILE = process.env.REGISTRY_FILE ?? '/srv/registry/registry.json';

/** Federation name (as in registry.json and remote ids) -> folder under /remotes/. */
const folders = {
  catalog: 'catalog',
  developerPortal: 'developer-portal',
};

const VERSION = /^[0-9A-Za-z][0-9A-Za-z._-]*$/;

function fail(message) {
  console.error(`registry: ${message}`);
  process.exit(1);
}

const entryOf = (name, version) => `/remotes/${folders[name]}/${version}/mf-manifest.json`;
const versionOf = (entry) => /^\/remotes\/[^/]+\/([^/]+)\/mf-manifest\.json$/.exec(entry)?.[1];

function read() {
  if (!fs.existsSync(REGISTRY_FILE)) return { remotes: [] };
  return JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf8'));
}

function show(registry) {
  if (registry.remotes.length === 0) console.log('(no remotes are live)');
  for (const { name, entry } of registry.remotes)
    console.log(`${name}\t${versionOf(entry) ?? entry}`);
}

const [command, ...args] = process.argv.slice(2);

if (command === 'show') {
  show(read());
} else if (command === 'set') {
  if (args.length === 0) fail('nothing to set, e.g. `set catalog=1.1.0`');
  const changes = args.map((arg) => {
    const [name, version] = arg.split('=');
    // Own keys only: `in` would also accept inherited names such as "toString".
    if (!Object.hasOwn(folders, name))
      fail(`unknown remote "${name}" (known: ${Object.keys(folders).join(', ')})`);
    if (!version || !VERSION.test(version)) fail(`invalid version "${version}" for ${name}`);
    // Only a published version can go live: a typo must not take a remote down.
    const manifest = path.join(REMOTES_DIR, folders[name], version, 'mf-manifest.json');
    if (!fs.existsSync(manifest))
      fail(`${name} ${version} is not published (${manifest} not found)`);
    return { name, version };
  });

  const registry = read();
  const live = new Map(registry.remotes.map((r) => [r.name, r.entry]));
  for (const { name, version } of changes) {
    const before = versionOf(live.get(name) ?? '') ?? '(none)';
    live.set(name, entryOf(name, version));
    console.log(`${name}: ${before} -> ${version}`);
  }
  // Same order every time, so the file only changes where a version changed.
  const remotes = Object.keys(folders)
    .filter((name) => live.has(name))
    .map((name) => ({ name, entry: live.get(name) }));

  // Write a temporary file and rename it: a rename within one file system is atomic, so nginx
  // serves either the old registry or the new one, never a half-written file.
  fs.mkdirSync(path.dirname(REGISTRY_FILE), { recursive: true });
  const tmp = `${REGISTRY_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify({ remotes }, null, 2)}\n`);
  fs.renameSync(tmp, REGISTRY_FILE);
} else {
  fail('usage: registry.mjs show | set <name>=<version>...');
}
