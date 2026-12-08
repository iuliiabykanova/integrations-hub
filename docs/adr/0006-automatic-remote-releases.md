# ADR 0006: The demo releases changed remotes automatically, versioned by commit

- Status: accepted
- Date: 2026-12-08

## Context

On the public demo (ADR 0002) only the shell followed `main`: `deploy-demo.yml` deployed it
after every commit. A remote went live only when a person ran "Release remote" with a version
they chose and then "Switch remote versions". This had three costs:

- A change that needed both the shell and a remote (the catalog's API prefetch, #43) reached the
  demo half-done: the e2e tests on the demo failed for it until someone released the remote.
- Someone had to remember which remotes changed and pick versions that were not taken yet.
- The demo showed whatever was released last, not what `main` contains.

What must stay: each remote is still released and rolled back on its own (ADR 0001), published
versions never change, a rollback works without a rebuild, and releasing by hand stays possible.

## Decision

1. **`deploy-demo.yml` releases remotes too**, after deploying the shell and before the checks:
   `infra/cloudflare/scripts/auto-release.sh`. The manual workflows stay; all three share the
   `cloudflare-demo` concurrency group, so only one of them writes to KV at a time.
2. **A remote's version is the commit that last changed it**, the first 12 characters of its
   SHA (`remote-version.mjs`): `git log -1 -- <inputs>`. The inputs are the remote's folder,
   every workspace package it depends on (directly or not: read from the `package.json` files),
   and the root files that change every build (`package.json`, `pnpm-lock.yaml`,
   `pnpm-workspace.yaml`, `.nvmrc`, `tsconfig.base.json`). The length is fixed because git
   lengthens `%h` as a repository grows, which would give the same commit a new version.
3. **"Changed" means "the live version is not that commit"**. So the same commit always gives
   the same answer: a re-run releases nothing, and a run that was skipped or cancelled is caught
   up by the next one. No diff against the previous commit is needed. The history must be
   complete: `fetch-depth: 0`, and the script refuses a shallow clone (pitfall #27).
4. **A version that was switched away from is not brought back.** `switch.sh` writes a KV key
   `switched-away/<remote>/<version>` for every version it replaces (not under `remotes/`, so
   the Worker does not serve it). If the computed version has that mark, a person or the CI
   rolled it back, and the release leaves it alone with a warning; the next commit that changes
   the remote gets a new version. A version that is published but has no mark and is not live
   was interrupted before its switch, and is switched to without a rebuild.
5. **New versions go live in one registry write**, then the demo is checked as a whole: the
   smoke test, all e2e tests, and the browser test that every catalog file comes from the new
   version. A change to the shell and a remote together is tested together.
6. **If any check fails, the remotes go back** to the versions they had before the run
   (`switch.sh` with the `previous` output, written before the switch so that a half-done switch
   is covered too), the job waits until the old versions are served, and the run fails. The new
   versions are now marked (decision 4) and stay published for investigation.
7. **Only the demo.** The Docker setup keeps its release jobs (`release-catalog`,
   `release-portal`, `registry`): it is a reference for a team's own infrastructure, where a
   pipeline would call the same scripts.

## Consequences

- `main` and the demo match without a human step, and the e2e tests on the demo no longer fail
  between merging a cross-cutting change and releasing its remote.
- **Remotes stay independent**: a commit to the shell or to one remote releases nothing else
  (checked on this repository: the catalog's version is #43, the portal's is #42, the last
  change to `packages/mf-shared`).
- **Versions are not semver and have no order of their own.** The order is in git, and
  `git show 739a7e73bebc` says what a version contains. Manual releases may still use `1.2.0`;
  the registry does not care.
- **Some releases are unnecessary**: the inputs are folders and root files, so a change to a
  remote's tests or to any dependency in the lockfile releases it. This is the safe side of the
  trade-off: a missed input would leave a changed remote unreleased. A release costs about two
  minutes of CI and one KV entry per file: 31 files (0.5 MB) for the catalog, 35 (3.3 MB, most
  of it source maps) for the portal. The free plan's KV limits on writes per day and on storage
  would be reached first by many releases a day (exact limits: unverified here).
- **A failed check rolls back the remotes even when the shell caused it.** That is safe (the
  previous versions were live and checked) but unnecessary. The shell is not rolled back
  automatically (`wrangler rollback` by hand).
- **Re-running a failed run does not retry the rolled-back version**: the fix is a new commit,
  or a switch by hand after investigation.
- **Runs for older commits**: like the shell's deploy, a run follows the commit the Docker
  workflow tested; the concurrency group keeps only the newest pending run, but a run for an
  older commit that starts after a newer one would switch back to that commit's versions.
- Tested before merge with unit tests (`remote-version.test.mjs`: inputs, unchanged and changed
  versions, shallow clone) and with the scripts run against a fake wrangler with KV in local
  files: a first release of both remotes, a re-run, a manual rollback, and an interrupted release.
  The workflow itself, with real KV, first runs after merge.

## Alternatives considered

- **Auto-increment the patch version** (1.1.0 → 1.1.1). Familiar, but "did the remote change"
  then needs the commit of each version stored somewhere, and a re-run after a failure would
  publish yet another version.
- **The version from `package.json`**, released when a developer bumps it (as with Changesets).
  Explicit and semver, but a forgotten bump means a change never reaches the demo, and a
  person has to pick a version again.
- **Path filters on `push`** (`on.push.paths`, one workflow per remote). Compares with the
  previous commit, not with what is live, so a skipped or failed run loses the change, and the
  release would not be checked together with the shell.
- **A hash of the build output** instead of the commit. Exactly "did the result change", but
  every run builds every remote, builds must be reproducible, and the catalog's build contains
  its own version in its base URL, so the hash would depend on the version it is meant to name.
- **Release every remote on every commit.** Simplest, but every deploy would switch every remote,
  which hides which remote changed and makes rollbacks coarser.
- **Publish automatically, switch by hand.** Safer, but half of the manual step remains and the
  demo still lags behind `main`. The automatic rollback covers the risk the manual switch was
  guarding against.
- **Nx or Turborepo "affected" detection.** Does the same graph walk with a cache, but adds a
  build tool to the repository for two remotes.
