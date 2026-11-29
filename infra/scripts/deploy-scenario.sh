#!/usr/bin/env bash
# Deploy and roll back a remote on a running compose setup, without touching the shell
# (docs/adr/0001-versioned-remote-releases.md). Run by CI after the first release:
#   infra/scripts/deploy-scenario.sh
# Expects catalog 1.0.0 and developerPortal 1.0.0 to be live.
set -euo pipefail

compose() { docker compose -f infra/compose.yaml "$@"; }
step() { printf '\n== %s\n' "$1"; }
fail() {
  echo "FAIL  $1"
  if [ "${GITHUB_ACTIONS:-}" = "true" ]; then echo "::error title=Deploy scenario::$1"; fi
  exit 1
}
expect_live() { node infra/scripts/expect-live.mjs "$@"; }
# What the browser actually loads and renders (e2e/tests/live-version.spec.ts).
expect_in_browser() {
  EXPECT_CATALOG_VERSION="$1" E2E_BASE_URL=http://localhost:8080 pnpm e2e live-version
}

web_before=$(compose ps -q web)

step 'Publish catalog 1.1.0: published, not live yet'
CATALOG_VERSION=1.1.0 compose run --rm --build release-catalog
expect_live catalog=1.0.0 developerPortal=1.0.0

step 'Deploy: catalog 1.1.0 goes live, the portal stays'
compose run --rm registry set catalog=1.1.0
expect_live catalog=1.1.0 developerPortal=1.0.0
expect_in_browser 1.1.0

step 'Roll back: catalog 1.0.0 again'
compose run --rm registry set catalog=1.0.0
expect_live catalog=1.0.0 developerPortal=1.0.0
expect_in_browser 1.0.0
status=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/remotes/catalog/1.1.0/mf-manifest.json)
[ "$status" = 200 ] || fail "catalog 1.1.0 should stay published after the rollback, got $status"

step 'An unpublished version cannot go live'
if compose run --rm registry set catalog=9.9.9; then fail 'set catalog=9.9.9 should have failed'; fi
expect_live catalog=1.0.0

step 'A published version cannot be overwritten'
if CATALOG_VERSION=1.0.0 compose run --rm --build release-catalog; then
  fail 'publishing catalog 1.0.0 again should have failed'
fi

step 'None of this restarted the web container'
[ "$(compose ps -q web)" = "$web_before" ] || fail 'the web container changed'
echo 'ok    same web container'

printf '\nDeploy scenario passed\n'
