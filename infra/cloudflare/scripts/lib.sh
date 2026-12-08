# Shared by release.sh, switch.sh and bootstrap.sh: Workers KV through wrangler.
# Sourced, not run. Scripts run from the repository root; wrangler from infra/cloudflare, where
# wrangler.toml defines the RELEASES binding. Needs CLOUDFLARE_API_TOKEN and
# CLOUDFLARE_ACCOUNT_ID in the environment (GitHub secrets in CI).

set -euo pipefail

# Pinned like any dependency; 4.20+ is needed for assets.run_worker_first. Overridable, e.g. to
# test the scripts against a fake.
WRANGLER=${WRANGLER:-"npx --yes wrangler@4.162.0"}
CF_DIR=infra/cloudflare

fail() {
  echo "FAIL  $1" >&2
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then echo "::error title=Cloudflare release::$1"; fi
  exit 1
}

# Wrangler 4 runs KV commands against a local emulation unless told otherwise: --remote is what
# makes them touch the real namespace.
kv() {
  (cd "$CF_DIR" && $WRANGLER kv "$@" --binding RELEASES --remote)
}

# kv_has <key>: whether the key exists (exact match, not just the prefix).
kv_has() {
  kv key list --prefix "$1" | node -e '
    let s = "";
    process.stdin.on("data", (d) => (s += d)).on("end", () => {
      // Only the JSON array: wrangler may print a banner around it.
      const list = JSON.parse(s.slice(s.indexOf("["), s.lastIndexOf("]") + 1) || "[]");
      process.exit(list.some((k) => k.name === process.argv[1]) ? 0 : 1);
    });
  ' "$1"
}

# kv_get_json <key> <file>: a JSON value into a file, without anything wrangler may print
# around it (a banner), checked to parse.
kv_get_json() {
  kv key get "$1" | node -e '
    let s = "";
    process.stdin.on("data", (d) => (s += d)).on("end", () => {
      const json = s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1);
      JSON.parse(json);
      process.stdout.write(json);
    });
  ' > "$2"
}

# registry_version <registry file> <name>: the version the registry points a remote at, or
# nothing.
registry_version() {
  node -e '
    const fs = require("node:fs");
    const [file, name] = process.argv.slice(1);
    const remotes = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")).remotes ?? []) : [];
    const entry = remotes.find((r) => r.name === name)?.entry ?? "";
    console.log(/^\/remotes\/[^/]+\/([^/]+)\/mf-manifest\.json$/.exec(entry)?.[1] ?? "");
  ' "$1" "$2"
}

# Remote federation name -> folder under /remotes/ (as in infra/scripts/registry.mjs).
folder_of() {
  case "$1" in
    catalog) echo catalog ;;
    developerPortal) echo developer-portal ;;
    *) echo "" ;;
  esac
}

# Versions as in infra/scripts/registry.mjs: safe as a path segment and a KV key part.
is_version() {
  echo "$1" | grep -Eq '^[0-9A-Za-z][0-9A-Za-z._-]*$'
}
