# Pitfalls log

Problems, traps and surprises met while building this project: what broke, why, how it was
solved, and whether it is worth reporting upstream. Newest entries go to the top of their
section.

Each entry:

- **Symptom**: what was observed
- **Cause**: why it happens (with the source file or version, when found)
- **Fix**: what the project does about it, and where
- **Upstream**: `report candidate` (worth an issue or PR; search for duplicates first),
  `reported: <link>`, `fixed in <version>`, or `no` (works as designed or our mistake)

| #   | Area              | Pitfall                                                                  | Upstream         |
| --- | ----------------- | ------------------------------------------------------------------------ | ---------------- |
| 1   | react-router      | A failed `lazy` route renders nothing, not its error boundary            | report candidate |
| 2   | react-router      | `useLoaderData<T>` treats a component type as a loader                   | report candidate |
| 3   | Module Federation | Retrying a failed remote needs no cache busting                          | no               |
| 4   | Module Federation | A load timeout does not cancel the download                              | no               |
| 5   | Module Federation | Webpack 5.112 breaks `@module-federation/enhanced` 2.9.x                 | report candidate |
| 6   | Module Federation | The host entry chunk must not have `[contenthash]`                       | no               |
| 7   | Module Federation | Vite remote in a Webpack host: "can't detect preamble" in dev            | report candidate |
| 8   | Module Federation | A failed `import()` of a remote chunk may stay cached                    | unverified       |
| 9   | i18n              | Remote's default namespace: types said one thing, runtime another        | no               |
| 10  | i18n              | `<html lang>` got `ru-RU` instead of the resolved `ru`                   | no               |
| 11  | CSS               | CSS Modules naming must be `*.module.css` for both bundlers              | no               |
| 12  | TypeScript        | `classnames` object form fails with `noUncheckedIndexedAccess`           | no               |
| 13  | Tooling           | TypeScript 7 is not supported by typescript-eslint yet                   | no (waiting)     |
| 14  | Tooling           | pnpm blocks `@swc/core` postinstall                                      | no               |
| 15  | Testing           | Headless Chrome `--virtual-time-budget` misleads on timed flows          | no               |
| 16  | Module Federation | `undici` alerts from MF's dts-plugin even with `dts: false`              | fixed in 2.9.3   |
| 17  | Testing           | Headless Chrome rejects clipboard writes without focus emulation         | no               |
| 18  | Module Federation | HMR crashes on a Webpack remote's page: `remoteEntry.js` injected        | no               |
| 19  | Module Federation | A Webpack remote's dev server needs a CORS header, Vite's does not       | no               |
| 20  | Mock API          | Fastify coerces body types and drops unknown fields by default           | no               |
| 21  | Testing           | RTK Query with a relative `baseUrl` fails in tests (Node `Request`)      | no               |
| 22  | Public demo       | Workers KV serves stale reads: wrong store for state that changes        | no               |
| 23  | Public demo       | Tests right after `wrangler deploy` can still reach the previous version | no               |
| 24  | Testing           | Playwright's `networkidle` does not wait for a client-side navigation    | no               |
| 25  | Module Federation | `ws` alert from MF's dts-plugin: exact pin, no patched MF release        | report candidate |
| 26  | Production setup  | A 404 sent as `immutable` stays cached after the file appears            | no               |
| 27  | Public demo       | In a shallow clone, `git log -- <path>` names the newest commit          | no               |
| 28  | Module Federation | Fast Refresh of a Vite remote in a Webpack host: accepted, not rendered  | no               |
| 29  | Module Federation | In dev, a Vite remote runs a second `react-dom` and React                | report candidate |
| 30  | Tooling           | Webpack 5.111 minifies HtmlWebpackPlugin's output again, without quotes  | no               |

## Routing

### 1. A failed `lazy` route renders nothing, not its error boundary

- **Symptom**: `/catalog` used `lazy: () => loadRemoteComponent(...)` and a static
  `ErrorBoundary`. With the remote down, the lazy function rejected (retries visibly ran),
  the shell header rendered, but `<main>` stayed empty: no error boundary, no console error.
- **Cause**: react-router 8.5.1, `_renderMatches` in `dist/development/lib/hooks.js`
  (around line 745): while a matched route still has `route.lazy`, rendering is cut to the
  nearest `HydrateFallback` (or the root). `lazy` is removed from the route only after it
  resolves, so after a rejection the route keeps it forever. The same check for a loader
  skips routes that have an error (`errors[route.id] === undefined`); the lazy branch does not.
  The router itself is fine with retrying: a rejected lazy promise is dropped from
  `lazyRouteFunctionCache` (`lib/router/router.js:2331`).
- **Fix**: remote routes load the remote in a `loader` and render it with a static
  `Component` (`apps/shell/src/remotes/remoteRoute.ts`, `RemotePage.tsx`). Loader errors
  reach the route's `ErrorBoundary`; progress bar and `HydrateFallback` still work.
- **Upstream**: report candidate (remix-run/react-router). Repro: data router, child route
  with static `ErrorBoundary` + `lazy` that rejects; expected the boundary, got an empty outlet.

### 2. `useLoaderData<T>` treats a component type as a loader

- **Symptom**: a loader returning a React component, read with
  `useLoaderData<ComponentType>()`, failed type checking: "JSX element type 'Page' does not
  have any construct or call signatures".
- **Cause**: `SerializeFrom<T>` (`lib/types/route-data.d.ts`) assumes any function type is
  the loader and infers its serialized return type. A function component is a function type.
  Typing it as a client loader (`ClientLoaderFunctionArgs`) does not help in data mode: the
  route's `loader` type then no longer matches.
- **Fix**: return an object, `{ Page }`, and read `useLoaderData<RemotePageData>()`.
- **Upstream**: report candidate (docs or types): a documented way to type non-serializable
  client data in data mode.

## Module Federation

### 29. In dev, a Vite remote runs its own `react-dom` and React next to the host's

- **Symptom**: checked with `@module-federation/vite` 1.23.11, Vite 8.3.5, React 19.3.1. On
  the shell's `/catalog` in `pnpm dev`, two copies of `react-dom` 19.3.1 registered in the
  React DevTools hook: the shell's (Webpack) and one from the catalog's Vite prebundle
  (`/node_modules/.vite/deps/react-dom_profiling.js`, requested by the catalog's
  `remoteEntry.js` through its `localSharedImportMap`). The catalog's
  `react/jsx-dev-runtime` also requires its own prebundled React (`require_react` from
  `react-*.js`), whose `useState` is not the shell's. The page renders with the shell's React and
  react-dom, hooks work. On the production build (the public demo) one renderer registers.
- **Cause**: in `serve` the plugin turns the "common subpaths" of `react` and `react-dom` into
  shares of their own with the remote as provider: `react/jsx-dev-runtime`,
  `react/compiler-runtime`, `react-dom/profiling` (`COMMON_SHARED_SUBPATHS` in
  `lib/sharedKeyMatcher-*.js`; added in `lib/index.js`, around lines 12515-12545). The dev
  manifest lists 9 shares, the production one our 6. At start-up `remoteEntry.js` seeds every
  share marked `materialize: true` (`__mfSeedLocalShared`, around line 4807): from the host if
  the host provides it, otherwise from the remote's own copy. The shell provides none of the
  three. Why they are marked although the catalog never imports `react-dom/profiling`:
  `getMaterializedShares` (around line 4355) adds the shares of every package that a used
  share depends on, reading `peerDependenciesMeta` too, and `react-i18next` lists `react-dom`
  there (optional). The flags and the seed order were checked in the generated module; that
  `react-i18next` is the trigger is read in the source (the only shared package that lists
  `react-dom`), not tested by removing it.
- **Fix**: none, by choice: development only and harmless so far (React DevTools would list two
  renderers; the catalog's JSX dev runtime uses its own React's dev internals). Checked
  workaround, not applied: `shareKey: 'react-dom'` on the `react-dom` share in the catalog's
  `vite.config.ts` stops the subpaths for it (the plugin skips them when `request` or
  `shareKey` is set): one renderer, HMR works, the production build differs only by that
  explicit `shareKey`. Not applied because it relies on that undocumented condition and changes
  the production config for a dev-only issue.
- **Upstream**: report candidate (seeding a dev-only subpath that the remote never imports and
  the host does not provide runs a second React renderer on the host's page).

### 28. Fast Refresh of a Vite remote inside a Webpack host is accepted but not rendered

- **Symptom**: checked with `@vitejs/plugin-react` 6.2.1, Vite 8.3.5, React 19.3.1, Chrome
  158 without extensions. On the shell's `/catalog` in `pnpm dev`, editing the catalog's CSS
  module or a component: Vite's client logged `[vite] hot updated: …`, the browser fetched and
  ran the new module, and nothing changed on screen, no reload, no error. On the catalog's own
  page (:3001) the same edits applied.
- **Cause**: the remote's Fast Refresh runtime finds React renderers through
  `__REACT_DEVTOOLS_GLOBAL_HOOK__` (`injectIntoGlobalHook`, `dist/refresh-runtime.js`, lines
  345-398): it reads `hook.renderers` and wraps `hook.inject`. react-dom registers in the hook
  when it loads, only if the hook exists. On the shell's page react-dom is the shell's and loads
  before any remote code, with no hook; the remote's preamble then creates an empty one, and a
  refresh has no renderer to update. The React DevTools extension creates the hook before the
  page, so with the extension HMR works (unverified: the extension was not installed in the
  check, a stub that behaves like it was).
- **Fix**: in development the shell's entry starts with `apps/shell/src/dev/index.ts`
  (`webpack.config.mjs`, dev mode only), which creates a minimal hook that keeps the renderers
  (`reactDevtoolsHook.ts`) unless one exists. Checked: CSS and component edits apply inside the
  shell, React state (a selected filter) survives, the production `main.js` is byte-identical.
- **Upstream**: no (a host without its own Fast Refresh is not a case the Vite plugin covers;
  the runtime's own comment says "it's important that renderer code runs _after_ this method
  call").

### 19. A Webpack remote's dev server needs a CORS header, a Vite one does not

- **Symptom**: with `headers` removed from the portal's `devServer`, http://localhost:3000/developer
  showed "This section is temporarily unavailable", and the console had
  `[ Federation Runtime ]: Failed to get manifest. #RUNTIME-003`. The catalog (Vite) on :3001
  loaded fine with no such setting.
- **Cause**: the MF runtime fetches `mf-manifest.json` with `fetch()` from the shell's origin
  (:3000), so the response must allow it. webpack-dev-server 6.1.0 sends no
  `Access-Control-Allow-Origin` by default (checked with `curl -H 'Origin: http://localhost:3000'`).
  The catalog's Vite 8.3.5 dev server answers `Access-Control-Allow-Origin: *` to any origin,
  `https://example.com` included (checked with curl); whether that is Vite's own default or
  set by `@module-federation/vite` is unverified. Whether the portal's script chunks would
  load without the header is unverified too: the manifest request fails first.
- **Fix**: `devServer.headers: { 'Access-Control-Allow-Origin': '*' }` in
  `apps/developer-portal/webpack.config.mjs`. In production the same header belongs on the
  remote's static server (nginx, planned in `infra/`).
- **Upstream**: no (secure default).

### 18. HMR crashes on a Webpack remote's own page: two runtimes, one hot-update callback

- **Symptom**: in `pnpm --filter @integrations-hub/developer-portal dev`, editing any file on
  http://localhost:3002 threw `TypeError: Cannot set properties of undefined (setting
'…index.module.css')` at `self.webpackHotUpdate_integrations_hub_developer_portal`
  (`remoteEntry.js`), plus `[webpack-dev-server] Update check failed: ChunkLoadError` from
  `main.js`. The change never applied.
- **Cause**: `HtmlWebpackPlugin` injects every entry, and `ModuleFederationPlugin` adds the
  container (`remoteEntry.js`) as an entry next to `main`. The page then runs two webpack
  runtimes with the same `output.uniqueName`. Each one sets `self[hotUpdateGlobal]` to its own
  function writing into its own `currentUpdate` (webpack 5.111.1,
  `lib/web/JsonpChunkLoadingRuntimeModule.js`, lines 397–406), so the last one loaded wins.
  `main.js` requests the update, and `remoteEntry.js` receives it with no update in progress
  (`currentUpdate` is `undefined`).
- **Fix**: `chunks: ['main']` in the portal's `HtmlWebpackPlugin` (`apps/developer-portal/webpack.config.mjs`).
  The standalone page does not need the container: `bootstrap.tsx` imports the exposed module
  directly. The build still emits `remoteEntry.js` and `mf-manifest.json` for hosts. Checked over
  CDP: a CSS edit applies in place, without a reload or errors. The shell is not affected: its
  page has only `main.js` (no `exposes`, so no container is emitted). On the shell's page
  (http://localhost:3000/developer) only the portal's `remoteEntry.js` runtime exists, and a
  portal CSS edit applies in place there too (checked over CDP).
- **Upstream**: no (two runtimes with one `uniqueName` on a page are a setup mistake).

### 25. A `ws` alert from MF's dts-plugin, with no MF release to bump to

- **Symptom**: Dependabot and `pnpm audit` report GHSA-37g9-w4hg-h9qr (high, memory exhaustion
  of a `ws` server through automatic pong replies) for `ws` 8.21.3. Patched 8.23.0 was out for
  weeks; nothing in the project uses `ws` directly.
- **Cause**: the same pattern as #16. `@module-federation/dts-plugin` 2.9.3 pins
  `"ws": "8.21.3"` exactly in its `package.json`, and so does the latest 2.9.5 (checked with
  `npm view`), so neither a lockfile update nor an MF bump picks a patched version. `ws` runs in
  Node for the plugin's type server; with `dts: false` it is installed but not started.
- **Update (2027-01-02)**: four more high advisories (GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr,
  GHSA-25qv-j4h4-x525, GHSA-8862-65x6-997w) cover 8.23.0 as well; 8.23.4 patches all of them.
  The latest dts-plugin, 2.9.7, pins 8.23.1, so an MF bump still does not help. Dependabot's own
  `ws` update job failed on `main`; that the exact override blocks it is `unverified`. The
  override covers only MF's copy: `webpack-dev-server` and `webpack-dev-middleware` take `ws` by
  range, so the lockfile needs `pnpm update -r --depth 100 ws` too.
- **Fix**: `overrides: '@module-federation/dts-plugin>ws': 8.23.4` in `pnpm-workspace.yaml`
  (scoped to that one parent; a minor within 8.x). Build, unit and e2e tests pass. Remove the
  override once an MF release pins a patched version or a range; check with
  `npm view @module-federation/dts-plugin dependencies.ws`.
- **Upstream**: report candidate (module-federation/core): a range such as `^8.21.3` instead of
  an exact pin would let users take security patches without waiting for an MF release.

### 16. Security alerts for `undici` come from MF even with `dts: false`

- **Symptom**: Dependabot and `pnpm audit` report 8 advisories (4 high) for `undici` 7.29.1,
  although nothing in the project uses it directly and type generation is off in both
  bundler configs (`dts: false`). Patched undici 7.30.1 had been out for weeks.
- **Cause**: `@module-federation/dts-plugin` 2.9.2 pins `"undici": "7.29.1"` exactly in its
  `package.json`, so the lockfile cannot pick a patched 7.x. The plugin is a dependency of
  `@module-federation/enhanced` (via itself, `manifest`, `rspack`, `cli`) and of
  `@module-federation/vite`, so it is installed regardless of the `dts` option. undici runs in
  Node at build/dev time only, not in the browser bundle.
- **Fix**: MF bumped in both apps to one runtime version: `@module-federation/enhanced` 2.9.3
  and `@module-federation/vite` 1.23.11 (runtime 2.9.3, dts-plugin 2.9.3 pins undici 7.30.1).
  Alternative not taken: `pnpm.overrides` for `undici`, a patch on top of MF's own pin.
  Because of the exact pin, each future undici advisory needs an MF release (or an override).
- **Upstream**: fixed in 2.9.3.

### 3. Retrying a failed remote needs no cache busting

- **Finding** (good to know, not a bug): before building retries, the MF runtime caches were
  checked. `@module-federation/runtime-core` 2.9.2 drops a failed manifest from
  `manifestLoading` (`plugins/snapshot/SnapshotHandler.js:184`) and a failed remote entry from
  `globalLoading` (`utils/load.js:240`). A plain second `loadRemote()` refetches.
- **Fix**: none needed; `apps/shell/src/remotes/resilience.ts` just retries. This holds only if
  the server does not let the browser cache the error: see #26.
- **Upstream**: no.

### 4. A load timeout does not cancel the download

- **Symptom/design note**: `Promise.race` with a timer rejects, but the underlying fetch or
  script load keeps going.
- **Cause**: `loadRemote()` takes no `AbortSignal`.
- **Fix**: accepted on purpose. The pending load stays in the MF cache, so the next retry
  joins it instead of starting a second download (`withTimeout` in `resilience.ts`).
- **Upstream**: no (an abort option would be a feature request).

### 5. Webpack 5.112 breaks `@module-federation/enhanced` 2.9.x

- **Symptom**: the shell build fails after bumping webpack to 5.112.0: enhanced cannot
  resolve `webpack/lib/util/extractUrlAndGlobal`.
- **Cause**: webpack 5.112.0 moved the file to `lib/externals/`; enhanced 2.9.2 and 2.9.3
  still require the old path (a deep import into webpack internals).
- **Fix**: webpack pinned to 5.111.1. Check before bumping:
  `pnpm --filter @integrations-hub/shell build`.
- **Upstream**: report candidate (module-federation/core), check for an existing issue first.

### 6. The host entry chunk must not have `[contenthash]`

- **Constraint**: the shell's `output.filename` cannot be `[name].[contenthash].js`.
- **Cause**: the MF runtime computes the entry chunk's path before `[contenthash]` exists.
- **Fix**: entry is `[name].js` (tiny: only the async boundary), async chunks keep hashes
  (`apps/shell/webpack.config.mjs`). Serve the entry with a short cache, like `remoteEntry.js`.
- **Upstream**: no (known constraint).

### 7. Vite remote in a Webpack host: "can't detect preamble" in dev

- **Symptom**: in dev, loading the catalog (Vite) into the shell (Webpack) page threw
  `@vitejs/plugin-react can't detect preamble`.
- **Cause**: Vite injects the React Fast Refresh preamble into its own `index.html`. The host
  page is not Vite's, so the remote's modules run without it.
- **Fix**: the catalog exposes a thin wrapper, `apps/catalog/src/exposes/CatalogPage.ts`,
  that imports `@vitejs/plugin-react/preamble` first. No-op in production builds.
- **Upstream**: report candidate (`@module-federation/vite`): inject the preamble for
  exposed modules in dev, or document the wrapper.

### 8. A failed `import()` of a remote chunk may stay cached

- **Concern** (not reproduced yet): if a remote's async chunk, not its entry, fails to load
  as an ES module, the browser may keep the failed module record, so a retry in the same tab
  fails again.
- **Fix**: the root error page offers a full reload. To verify when e2e tests exist.
- **Upstream**: unverified.

## i18n

### 9. Remote's default namespace: types said one thing, runtime another

- **Symptom**: standalone catalog rendered raw keys (`title`) while `t('title')` type-checked.
- **Cause**: `i18next.d.ts` declared `defaultNS: 'catalog'`, but the standalone init kept
  i18next's default namespace, `translation`.
- **Fix**: `ns`/`defaultNS` set in the standalone init from the same constant the types use
  (`apps/catalog/src/i18n/namespace.ts`, no side effects). Inside the shell the default
  namespace is the shell's, so catalog components always pass `CATALOG_NS` explicitly.
- **Upstream**: no.

### 10. `<html lang>` got `ru-RU` instead of the resolved `ru`

- **Symptom**: `<html lang="ru-RU">` on a page rendered from the `ru` resources.
- **Cause**: the `languageChanged` handler used the detected code (`i18n.language`).
- **Fix**: use `i18n.resolvedLanguage`, in the shell and the catalog.
- **Upstream**: no.

## Styles and TypeScript

### 11. CSS Modules naming must be `*.module.css` for both bundlers

- **Cause**: Vite only treats `*.module.css` as CSS Modules; Webpack's css-loader can be told
  anything.
- **Fix**: one convention, `*.module.css`, with css-loader `modules.auto` in the shell.
- **Upstream**: no.

### 12. `classnames` object form fails with `noUncheckedIndexedAccess`

- **Symptom**: `cn({ [styles.active]: isActive })` does not compile.
- **Cause**: with `noUncheckedIndexedAccess`, `styles.active` is `string | undefined`, which
  is not a valid computed key.
- **Fix**: argument form, `cn(styles.a, isActive && styles.b)`.
- **Upstream**: no.

## Mock API

### 20. Fastify coerces body types and drops unknown fields by default

- **Symptom**: with a body schema `{ name: { type: 'string' } }` and
  `additionalProperties: false`, `POST { "name": 123, "extra": 1 }` was accepted with 200, and the
  handler got `{ "name": "123" }`. A mock that accepts what the real API would reject hides
  client bugs.
- **Cause**: Fastify 5.12.8 compiles schemas with `@fastify/ajv-compiler` 4.0.8, whose defaults
  (`lib/default-ajv-options.js`) are `coerceTypes: 'array'` and `removeAdditional: true`: the
  number becomes a string, and the extra field is removed instead of failing
  `additionalProperties: false`.
- **Fix**: `ajv.customOptions: { coerceTypes: false, removeAdditional: false }` in
  `buildApp()` (`apps/mock-api/src/app.ts`); the same request now gets 400 `validation`. Covered
  by `app.test.ts` ("a number instead of a string", "an unknown field"). Coercion is handy for
  querystrings (`?limit=10`); routes that need it should then declare numeric params explicitly.
- **Upstream**: no (documented default).

## Production setup

### 26. A 404 sent as `immutable` stays cached after the file appears

- **Symptom**: checked in Chrome 158 against the production layout (shell and catalog builds,
  `/remotes/catalog/<version>/`) with nginx's headers: while the catalog's `mf-manifest.json` was
  a 404, the shell showed its fallback, as it should. Once the file was there, "Try again" and a
  reload still showed the fallback, and the server saw no new request for the manifest. Of the
  four requests of the first load (the early request and three attempts) only the first reached
  the server; the rest came from the cache. A new browser profile got the page.
- **Cause**: `add_header Cache-Control "public, max-age=31536000, immutable" always` on
  `/remotes/` and on hashed shell chunks in `infra/nginx/default.conf`. `always` adds the header
  to every status, 404 included, and a 404 with explicit freshness is cacheable (RFC 9111). So a
  user who once met a missing file kept the 404 for a year. How it could happen: a remote or
  shell file requested before it is published, or a release removed and published again. The
  Worker of the public demo was not affected: its 404 had no `Cache-Control` and no
  `Last-Modified`, so nothing to cache heuristically (same result as `no-store` in the check).
- **Fix**: a `map $status` in `default.conf`: the immutable header for 200, 206 and 304 only,
  `no-store` for everything else. The Worker's `notFound()` sends `no-store` explicitly too. The
  smoke test (`infra/scripts/smoke.mjs`) checks that a missing remote version and a missing shell
  chunk are not cached, for both targets. Retried in Chrome with `no-store` and without the
  header: one request per attempt, "Try again" and a reload show the page.
- **Upstream**: no (our configuration; `always` is documented).

## Public demo (Cloudflare)

### 27. In a shallow clone, `git log -- <path>` names the newest commit

- **Symptom**: checked with git 2.50.1 while writing the automatic remote release (ADR 0006),
  before it ran in CI. In a full clone `git log -1 --format=%h -- apps/catalog` gave `739a7e7`,
  the last commit that changed the catalog. In a `git clone --depth 1` of the same commit it
  gave `a890519`, the checked-out commit, which only changed `docs/`. A remote's automatic
  version is that commit, so every run would see every remote as changed and release it.
- **Cause**: a shallow clone has no parents for its oldest commit, so git compares it with an
  empty tree: that commit "adds" every file and matches any path. `actions/checkout` clones with
  `fetch-depth: 1` by default.
- **Fix**: `deploy-demo.yml` checks out with `fetch-depth: 0`, and
  `infra/cloudflare/scripts/remote-version.mjs` refuses a shallow clone
  (`git rev-parse --is-shallow-repository`), covered by `remote-version.test.mjs`.
- **Upstream**: no (how shallow history works).

### 23. Tests right after `wrangler deploy` can still reach the previous version

- **Symptom**: the first "Deploy demo" run with the Durable Object fix failed two e2e tests that
  use `/api/*` (the API key flow and the catalog's "Try again"). Minutes later the same suite
  passed 8/8 against the same demo, and the key that the CI test had created was not in the
  Durable Object's list at all.
- **Cause** (`unverified`: inferred from the above, not seen in Cloudflare's logs): a new Worker
  version takes a while to reach every location, so requests sent right after `wrangler deploy`
  (wrangler 4.162.0) were partly served by the previous version, which still kept keys in KV.
- **Fix**: `wrangler deploy --var GIT_COMMIT:<sha>`; the Durable Object reports it in
  `/api/health` (`infra/cloudflare/src/demoApi.ts`), and `.github/workflows/deploy-demo.yml`
  waits until health reports the deployed commit three times in a row before the smoke and e2e
  tests.
- **Then**: with that wait (3 minutes), the next run timed out, although minutes later health
  reported the right commit. Cause (documented): since 2026-10-30 Durable Objects **defer code
  updates** by default, up to 300 s: an active object keeps running the old code until it
  hibernates or the delay runs out, and the polling kept it active. Fix:
  `[durable_objects.code_update_strategy] mode = "immediate"` in `infra/cloudflare/wrangler.toml`
  (a request in flight during a deploy may fail), and the wait raised to 6 minutes in case the
  setting is not applied.
- **Upstream**: no.

### 22. Workers KV serves stale reads: wrong store for state that changes

- **Symptom**: on the public demo (Workers, API keys in KV), the e2e test "create a key, copy
  its secret once, then revoke it" failed at its last step: after a page reload the revoked key
  was not shown as revoked. Polling `GET /api/keys` every 10 s showed the key as `active` for
  about 40 s after the revoke, then `revoked`. Locally the same code passed (a fake KV, a Node
  stand-in for the Worker): only the real KV shows it.
- **Cause**: KV is eventually consistent and caches reads at the edge (60 s by default), so a
  read after a write can return the old value. For the demo API it is worse than a stale
  screen: create and revoke are read-modify-write on one list, so two writes within a minute
  can overwrite each other.
- **Fix**: the demo API's keys live in a Durable Object (`infra/cloudflare/src/demoApi.ts`,
  SQLite-backed, available on the Workers Free plan): one instance, one request at a time,
  strongly consistent storage. `worker.ts` sends every `/api/*` request to the same instance.
  KV stays for remote versions and the registry, which are written rarely and read a lot, where
  a minute of propagation is acceptable (ADR 0002).
- **Upstream**: no (documented behaviour of KV).

## Tooling

### 30. Webpack 5.111 minifies HtmlWebpackPlugin's output again, without quotes

- **Symptom**: the shell's production `index.html` had attribute values without quotes and void
  tags without a closing slash (`<meta property=og:url content=https://….workers.dev/>`),
  although HtmlWebpackPlugin's default minify options keep both (`keepClosingSlash: true`, no
  `removeAttributeQuotes`). Calling `html-minifier-terser` 6.1.0 with those options directly
  keeps the quotes.
- **Cause**: webpack 5.111.1 ships native HTML support. `experiments.html` defaults to `"auto"`
  and stays on when no user rule matches `.html` (`lib/config/defaults.js`), and the default
  minimizer then also minifies every emitted `.html` asset with webpack's own minifier
  (`lib/html/htmlMinify.js`, `optimization.minimizeOptions.html`), after HtmlWebpackPlugin has
  minified it. Unquoted values are valid HTML; whether a link preview crawler misreads them is
  `unverified`, but `content=https://….dev/>` is the shape naive parsers get wrong.
- **Fix**: `optimization.minimizeOptions.html: false` in `apps/shell/webpack.config.mjs`. The
  page is minified once, by HtmlWebpackPlugin, with quotes; JavaScript minification is unchanged
  (`main.js` byte-identical).
- **Upstream**: no (documented new default; webpack's own comment in `lib/html/syntax.js` notes
  that dropping quotes can break post-processors that assume them).

### 13. TypeScript 7 is not supported by typescript-eslint yet

- **Fix**: TypeScript pinned to 6.x; revisit when typescript-eslint supports 7.
- **Upstream**: no (waiting on their release).

### 14. pnpm blocks `@swc/core` postinstall

- **Symptom**: pnpm refuses to run install scripts of new packages.
- **Cause**: pnpm's build-script allowlist (`allowBuilds` in `pnpm-workspace.yaml`).
- **Fix**: `@swc/core: false`: its binary comes from optional dependencies, the postinstall
  is not needed. Every new package with an install script is a separate, explicit decision.
- **Upstream**: no (works as designed, and a good default).

## Testing

### 24. Playwright's `networkidle` does not wait for a client-side navigation

- **Symptom**: the first run of `pnpm measure` reported 0 bytes of JavaScript for the step
  "→ /catalog" (a click on the menu link), and the catalog's files were counted in the next step.
- **Cause**: `page.waitForLoadState('networkidle')` (Playwright 1.65.1) is about the page's load
  states. A click handled by react-router changes the URL without loading the page again, so the
  page is still "network idle" from its first load and the wait returns at once, before the
  remote's files are requested.
- **Fix**: `e2e/measure/measure.ts` waits for the route's own content (or the shell's fallback),
  then for a quiet network it tracks itself over the DevTools protocol: no request in flight for
  2 s (longer than the shell's retry pauses).
- **Upstream**: no (load states are per document, as documented).

### 21. RTK Query with a relative `baseUrl` fails in tests: Node's `Request` has no base URL

- **Symptom**: with `fetchBaseQuery({ baseUrl: '/api' })`, every query in the portal's vitest
  tests failed with `TypeError: Failed to parse URL from /api/keys` (cause: `Invalid URL`),
  although `fetch` was stubbed. The same code works in the browser.
- **Cause**: `fetchBaseQuery` builds `new Request(url, config)` itself before calling `fetch`
  (`@reduxjs/toolkit` 2.14.0, `src/query/fetchBaseQuery.ts`, line 320), so a stubbed `fetch`
  never sees the call. In the browser a relative URL resolves against the page; Node 24.19's
  `Request` has no page and rejects it. Under vitest's jsdom environment (jsdom 30.1.3)
  `location` exists, but `Request` is still Node's and ignores it (checked).
- **Fix**: `API_BASE_URL` is `location.origin` + `/api` (empty origin without a `location`) in
  `apps/developer-portal/src/api/portalApi.ts`. In the browser that is the same as `/api` (the
  page's origin: the shell's or the portal's own), in jsdom tests `http://localhost:3000/api`.
  The catalog is not affected: it calls `fetch('/api/services')` directly, and the stub gets
  the string.
- **Upstream**: no (Node has no document to resolve against).

### 17. Headless Chrome rejects `navigator.clipboard.writeText` without focus emulation

- **Symptom**: checking the developer portal's "Copy" button over CDP, the click always
  ended in the "could not copy" fallback, even with clipboard permissions granted via
  `Browser.grantPermissions` and the click sent with `userGesture: true`.
- **Cause**: the Clipboard API writes only from a focused document, and a headless page is not
  focused (Chrome 158.0.8127.37, `--headless=new`). The rejection is the same one a real user
  gets in a background tab, so the app's fallback was right; the check was wrong.
- **Fix**: in CDP checks, send `Emulation.setFocusEmulationEnabled { enabled: true }` before
  navigating, plus `Browser.grantPermissions` for `clipboardReadWrite` and
  `clipboardSanitizedWrite`; then `navigator.clipboard.readText()` returns the copied secret.
  Without focus emulation the same script checks the fallback path. Unit tests mock the
  Clipboard API (jsdom has none): `NewKeySecret.test.tsx`.
- **Upstream**: no.

### 15. Headless Chrome `--virtual-time-budget` misleads on timed flows

- **Symptom**: `--dump-dom` showed an empty route for a flow with retries and pauses, hard to
  tell from a real bug.
- **Cause**: virtual time fast-forwards timers, but the dump is not tied to the app finishing
  its work; no console or network output either.
- **Fix**: for timed scenarios, drive Chrome over CDP (`--remote-debugging-port` plus the
  `WebSocket` built into Node 22+): real time, console, network requests, clicks.
  Playwright e2e will replace this.
- **Upstream**: no.
