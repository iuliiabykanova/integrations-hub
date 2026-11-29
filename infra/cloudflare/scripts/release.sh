#!/usr/bin/env bash
# Publish a remote version to the demo's KV (docs/adr/0002-public-demo-on-cloudflare.md):
#   infra/cloudflare/scripts/release.sh catalog 1.1.0
#   infra/cloudflare/scripts/release.sh developer-portal 1.0.1
# Builds the remote, then uploads it under remotes/<folder>/<version>/. It is not live until
# switch.sh points the registry at it. A published version is never overwritten.
. "$(dirname "$0")/lib.sh"

folder=${1:-}
version=${2:-}
case "$folder" in
  catalog) package=@integrations-hub/catalog ;;
  developer-portal) package=@integrations-hub/developer-portal ;;
  *) fail "usage: release.sh catalog|developer-portal <version>" ;;
esac
is_version "$version" || fail "invalid version \"$version\""

manifest="remotes/$folder/$version/mf-manifest.json"
if kv_has "$manifest"; then fail "$folder $version is already published; versions are immutable"; fi

echo "== Build $folder $version"
if [ "$folder" = catalog ]; then
  # Vite bakes an absolute base in: the catalog is built for its version folder.
  CATALOG_BASE="/remotes/catalog/$version/" pnpm --filter "$package" build
else
  pnpm --filter "$package" build
fi

# The same checks as the Docker release job (infra/scripts/publish-remote.mjs): a valid
# version, an mf-manifest.json, and a publicPath that matches the folder.
staging=$(mktemp -d)
REMOTES_DIR="$staging" RELEASE_VERSION="$version" \
  node infra/scripts/publish-remote.mjs "$folder" "apps/$folder/dist"

echo "== Upload to KV"
node infra/cloudflare/scripts/kv-bulk.mjs "$staging/$folder/$version" "remotes/$folder/$version" \
  > "$staging/bulk.json"
# The manifest goes last: once it exists, every file of the version does (switch.sh and
# registry.mjs treat "manifest present" as "published").
node -e '
  const fs = require("node:fs");
  const [bulk, files, manifest] = process.argv.slice(1);
  const entries = JSON.parse(fs.readFileSync(bulk, "utf8"));
  const isManifest = (e) => e.key.endsWith("/mf-manifest.json");
  fs.writeFileSync(files, JSON.stringify(entries.filter((e) => !isManifest(e))));
  fs.writeFileSync(manifest, JSON.stringify(entries.filter(isManifest)));
' "$staging/bulk.json" "$staging/files.json" "$staging/manifest.json"
kv bulk put "$staging/files.json"
kv bulk put "$staging/manifest.json"

echo "published $folder $version (not live yet: run switch.sh)"
