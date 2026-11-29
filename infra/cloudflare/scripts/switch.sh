#!/usr/bin/env bash
# Make published remote versions live on the demo (a deploy), or switch back (a rollback):
#   infra/cloudflare/scripts/switch.sh catalog=1.1.0 [developerPortal=1.0.0]
# Reuses infra/scripts/registry.mjs: the current registry and the manifests of the requested
# versions are copied from KV into a temporary folder laid out like the Docker volumes, so the
# same code refuses unpublished versions and writes the new registry. KV serves it everywhere
# within about a minute.
. "$(dirname "$0")/lib.sh"

[ "$#" -gt 0 ] || fail "usage: switch.sh <name>=<version>..."

work=$(mktemp -d)
remotes="$work/remotes"
registry="$work/registry.json"

if kv_has registry.json; then kv_get_json registry.json "$registry"; fi

for change in "$@"; do
  name=${change%%=*}
  version=${change#*=}
  folder=$(folder_of "$name")
  # Unknown names and odd versions are left for registry.mjs to reject with a clear message.
  if [ -z "$folder" ] || ! is_version "$version"; then continue; fi
  key="remotes/$folder/$version/mf-manifest.json"
  if kv_has "$key"; then
    mkdir -p "$remotes/$folder/$version"
    kv_get_json "$key" "$remotes/$folder/$version/mf-manifest.json"
  fi
done

REMOTES_DIR="$remotes" REGISTRY_FILE="$registry" node infra/scripts/registry.mjs set "$@"
kv key put registry.json --path "$registry"

echo "== Live now (other locations within about a minute)"
REMOTES_DIR="$remotes" REGISTRY_FILE="$registry" node infra/scripts/registry.mjs show
