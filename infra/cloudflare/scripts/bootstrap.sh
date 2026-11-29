#!/usr/bin/env bash
# First deploy only: if no remote version is live yet, publish 1.0.0 of both remotes and make
# them live, so the demo works right after its first deploy. Does nothing once a registry exists.
#   infra/cloudflare/scripts/bootstrap.sh
. "$(dirname "$0")/lib.sh"

if kv_has registry.json; then
  echo "registry.json exists: remotes are released separately (release.sh, switch.sh)"
  exit 0
fi

dir=$(dirname "$0")
for folder in catalog developer-portal; do
  if kv_has "remotes/$folder/1.0.0/mf-manifest.json"; then
    echo "$folder 1.0.0 already published"
  else
    "$dir/release.sh" "$folder" 1.0.0
  fi
done
"$dir/switch.sh" catalog=1.0.0 developerPortal=1.0.0
