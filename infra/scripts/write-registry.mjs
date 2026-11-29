// Print the production registry.json for the given remote versions:
//   node infra/scripts/write-registry.mjs catalog=1.2.0 developerPortal=0.4.1 > registry.json
// Entries are same-origin paths into the versioned remote folders that nginx serves
// (infra/nginx/default.conf). Switching a version here is a deploy; switching it back, a rollback.

/** Federation name (as in registry.json and remote ids) -> folder under /remotes/. */
const folders = {
  catalog: 'catalog',
  developerPortal: 'developer-portal',
};

const VERSION = /^[0-9A-Za-z][0-9A-Za-z._-]*$/;

const versions = Object.fromEntries(process.argv.slice(2).map((arg) => arg.split('=')));

const remotes = Object.entries(folders).map(([name, folder]) => {
  const version = versions[name];
  if (!version || !VERSION.test(version)) {
    console.error(`write-registry: missing or invalid version for "${name}" (got "${version}")`);
    process.exit(1);
  }
  return { name, entry: `/remotes/${folder}/${version}/mf-manifest.json` };
});

process.stdout.write(`${JSON.stringify({ remotes }, null, 2)}\n`);
