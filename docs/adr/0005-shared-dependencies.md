# ADR 0005: Share only what must be single on the page; same major, exact pins

- Status: accepted
- Date: 2026-12-04

## Context

Module Federation lets apps share dependencies: a remote can use the copy of React the shell
already loaded instead of bundling its own. Every shared package is also a contract between
separately deployed apps (ADR 0001): its version has to fit every app on the page, and changing
it can break an app that was not redeployed. Two bundlers take part (the shell and the developer
portal on Webpack, the catalog on Vite), so the configuration has to mean the same in both.

Two questions:

1. **What to share.** Sharing saves bytes on remote routes but couples releases.
2. **Which versions are compatible.** Apps are deployed at different times, so the page may run
   the shell built last week with a remote built today.

## Decision

1. **Shared = what must exist once on the page**, not what is merely common. The list is
   `react`, `react/jsx-runtime`, `react-dom`, `react-dom/client`, `i18next`, `react-i18next`
   (`packages/mf-shared/index.js`). Two Reacts break hooks and context across the shell and a
   remote; two i18next instances break the shell's language switch for the remotes. Subpaths are
   listed separately because bundlers share them as separate modules.
2. **Everything else is bundled by each app**, even if several use it:
   - Redux Toolkit and react-redux: the portal's store is its internal detail; the shell renders
     a plain component (README, "How remotes are loaded");
   - the event bus: every app has its own copy, the contract is the event types (ADR 0003);
   - react-router: only the shell routes; remotes render inside its routes;
   - `classnames`: small and stateless, a duplicate costs bytes, not correctness.
3. **All shared packages are singletons** (`singleton: true`). Without it the runtime may load a
   second copy when versions differ, which is the bug the list exists to prevent.
4. **`requiredVersion: ^<major>.0.0`**, derived from each app's own `package.json`
   (`createSharedConfig`). Apps pin exact versions (`saveExact`); the federation contract only
   asks for the same major, so a remote released with a newer patch or minor still shares the
   shell's instance. `createSharedConfig` fails the build if a shared package is missing from an
   app or is not pinned exactly.
5. **No `strictVersion`.** On a major mismatch the MF runtime logs a warning and still hands out
   the singleton that is already loaded (`@module-federation/runtime-core` 2.9.3,
   `utils/share.js`, lines 189-192; read in the source, not reproduced). With `strictVersion` it
   would throw instead, and the shell would show its fallback for that remote.
6. **One list for both bundlers.** `packages/mf-shared` is plain JavaScript checked by `tsc`
   (JSDoc), imported by `webpack.config.mjs` and `vite.config.ts` alike, without a build step.
7. **Shared modules are loaded asynchronously** (not `eager`). Every app's entry is a dynamic
   `import('./bootstrap')`, the async boundary where the runtime negotiates shared modules
   before any code uses them.
8. **All apps keep the same versions of shared packages.** `pnpm test` (and so CI) fails
   otherwise: `packages/mf-shared/versions.test.js` compares them in every app that uses
   `mf-shared` and names the package and the versions that differ.

## Consequences

- **Bytes** (`docs/measurements.md`, 2026-12-02): sharing makes the shell 13 KB (gzip) heavier
  (separate chunks for shared modules, the share-scope runtime) and every remote route about 25 %
  lighter (−12.6 KB on the catalog, −19.5 KB on the portal). The saving is smaller than "a React
  per remote": an exposed page is rendered by the shell, so `react-dom` stays in the shell
  either way.
- **Correctness is the main reason, not bytes**: a build without sharing (`MF_SHARED=none`) did
  not work at all; the shell showed its fallback for both remotes.
- **Which copy runs.** The shell starts first and loads its React and i18next; when a remote asks
  for them later, the runtime gives it the copy that is already loaded. In practice the page
  runs the shell's versions, and a remote must work with them.
- **A major upgrade of a shared package is a coordinated change.** A remote released alone with
  React 20 next to a shell on React 19 gets a console warning and React 19. It may work or fail
  at runtime; if it fails, the shell's error boundary contains it (ADR 0004). Patch and minor
  upgrades can go out per app.
- **The list is short on purpose**: every package added to it becomes a cross-team contract and a
  release dependency. A package goes on the list only if two copies are a bug, not a cost.
- **Runtime remotes keep start-up independent.** The default share strategy (`version-first`)
  loads the entries of all remotes known at start-up to compare versions
  (`runtime-core` 2.9.3, `shared/index.js`, line 321). The shell knows no remotes until it reads
  the registry, so its start does not wait for them, and a down remote cannot delay it.
- Gap: the major-mismatch path (decision 5) is known from the source only. (The second gap,
  equal versions as a convention without a check, was closed by `versions.test.js`.)

## Alternatives considered

- **Share nothing.** Every remote self-contained, no version coupling at all. Rejected: two Reacts
  and two i18next instances on one page do not work (measured, see above).
- **Share everything common** (Redux, react-router, classnames, the bus). More bytes saved, but
  each package becomes a contract, the portal's store would leak into the shell's concerns, and a
  minor upgrade of any of them would need all apps to agree.
- **`strictVersion: true`.** A mismatch would fail loudly instead of a warning. Not taken: the
  remote would be unavailable even when the new major would have worked, and the runtime error
  would be retried and shown as "unavailable", not as a broken contract. Equal versions across
  apps are checked in CI (decision 8), so a mismatch can only come from releasing apps built
  from different commits.
- **`requiredVersion` equal to the exact pinned version.** Every patch release of React in one
  app would trigger warnings in all the others; the exact pins already keep builds reproducible.
- **Externals / import maps** (one React from a CDN for all apps). Works across bundlers, but
  moves version management out of the build into the page's HTML, and Vite and Webpack handle
  externals differently; Module Federation already solves it in both.
