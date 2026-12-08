#!/usr/bin/env bash
# Wait until the demo serves the given remote versions (KV spreads a new registry.json within
# about a minute), up to 2 minutes:
#   infra/cloudflare/scripts/wait-live.sh https://….workers.dev catalog=1.1.0 [developerPortal=…]
set -euo pipefail

base=${1:?usage: wait-live.sh <demo url> <name>=<version>...}
shift
[ "$#" -gt 0 ] || { echo "usage: wait-live.sh <demo url> <name>=<version>..." >&2; exit 1; }

for attempt in $(seq 1 24); do
  if BASE_URL="$base" node infra/scripts/expect-live.mjs "$@"; then exit 0; fi
  echo "attempt $attempt: not live everywhere yet"
  sleep 5
done
exit 1
