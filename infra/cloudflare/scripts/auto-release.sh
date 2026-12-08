#!/usr/bin/env bash
# Release every remote whose sources changed and make it live on the demo
# (docs/adr/0006-automatic-remote-releases.md). Run by deploy-demo.yml for each commit on main:
#   infra/cloudflare/scripts/auto-release.sh
# A remote's version is the commit that last changed its sources (remote-version.mjs):
# - live already: nothing to do;
# - switched away from before (a rollback by hand or by CI; switch.sh marks it): left alone,
#   the next commit that changes the remote releases a new version;
# - published but never live (a release interrupted before its switch): switched to;
# - new: published, then switched to.
# All switches go in one registry write. In GitHub Actions writes the outputs `previous` and
# `switched` (name=version pairs) for the checks and the rollback in deploy-demo.yml; `previous`
# comes before the switch, so a switch that failed half-way can be rolled back too.
. "$(dirname "$0")/lib.sh"

dir=$(dirname "$0")
registry=$(mktemp -d)/registry.json
if kv_has registry.json; then kv_get_json registry.json "$registry"; fi

output() {
  if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "$1=$2" >> "$GITHUB_OUTPUT"; fi
  echo "$1: ${2:-(none)}"
}

switch_to=()
previous=()
for name in catalog developerPortal; do
  folder=$(folder_of "$name")
  version=$(node "$dir/remote-version.mjs" "$folder")
  live=$(registry_version "$registry" "$name")
  if [ "$live" = "$version" ]; then
    echo "== $name $version is live: no changes"
    continue
  fi
  if kv_has "switched-away/$folder/$version"; then
    echo "== $name $version was switched away from (live: ${live:-none}): left as is"
    if [ "${GITHUB_ACTIONS:-}" = "true" ]; then
      echo "::warning title=Remote release::$name $version was rolled back; a new commit to it releases a new version"
    fi
    continue
  fi
  if kv_has "remotes/$folder/$version/mf-manifest.json"; then
    echo "== $name $version is published, never live: switching to it"
  else
    echo "== $name: ${live:-none} -> $version"
    "$dir/release.sh" "$folder" "$version"
  fi
  switch_to+=("$name=$version")
  if [ -n "$live" ]; then previous+=("$name=$live"); fi
done

if [ "${#switch_to[@]}" -eq 0 ]; then
  output switched ''
  exit 0
fi

output previous "${previous[*]:-}"
"$dir/switch.sh" "${switch_to[@]}"
output switched "${switch_to[*]}"
