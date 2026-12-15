# integrations-hub

[![CI](https://github.com/iuliiabykanova/integrations-hub/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/iuliiabykanova/integrations-hub/actions/workflows/ci.yml)

Micro-frontend reference architecture: Module Federation, Webpack + Vite, runtime remote registry, resilient loading.

**Live demo: [https://integrations-hub.iuliiabykanova.workers.dev](https://integrations-hub.iuliiabykanova.workers.dev)** · [Architecture decisions](docs/adr) · [Measurements](docs/measurements.md) · [Pitfalls](docs/pitfalls.md)

![Developer portal: monthly quota, requests over the last 7 days and API keys](docs/screenshot.png)

## What this is

A small, working platform where marketplace sellers browse a catalog of integration services and
manage API keys, built as independently deployed micro-frontends. The domain is invented; the
point is the architecture and the trade-offs behind it:

- **Runtime registry.** The shell is built without knowing its remotes. A `registry.json` says
  which version of each remote is live, so a deploy or a rollback is one command and rebuilds
  nothing.
- **Mixed bundlers.** One remote is built with Vite, the other with Webpack, and both share a
  single list of singleton dependencies.
- **Isolated state.** The developer portal keeps its Redux Toolkit store inside the remote.
  Remotes talk to each other through typed events, not through a shared store.
- **Failures stay contained.** A remote that is down or crashes replaces only its own route,
  with a timeout, retries and a "Try again" fallback.
- **Measured, not assumed.** Sharing singletons makes every remote route about 25 % lighter;
  requesting the registry and manifest early cut the LCP of remote routes by about 240 ms locally.

Every decision has an [ADR](docs/adr) with the alternatives considered, and the traps met on the
way are written down in [pitfalls](docs/pitfalls.md).

## Architecture

```mermaid
flowchart LR
  B[Browser] --> S["Shell (Webpack)<br/>routing, layout, notifications"]
  S -- "reads at runtime" --> R[("registry.json<br/>live version per remote")]
  S -- "/catalog: loads the live version" --> C["Catalog (Vite remote)<br/>services showcase"]
  S -- "/developer: loads the live version" --> P["Developer portal (Webpack remote)<br/>API keys, usage, own Redux store"]
  C -- "/api/services" --> A[("API")]
  P -- "/api/keys, /api/usage" --> A
  P -. "typed window events<br/>apiKey:created / revoked" .-> S
```

Production: one nginx origin serves the shell, every remote version
(`/remotes/<name>/<version>/`, cached for a year) and the registry (`no-store`). The public demo
runs the same contract on Cloudflare Workers.

## Status

Reference implementation, actively maintained. See the [issues](../../issues) for the roadmap.

## Getting started

Requires Node 24 (see `.nvmrc`) and pnpm (version pinned in `package.json`).

```sh
pnpm install
pnpm dev     # shell :3000, catalog (Vite) :3001, developer portal (Webpack) :3002, mock API :3003
```

Open `http://localhost:3000/catalog` or `http://localhost:3000/developer`: the shell reads
`infra/registry.json` at runtime and loads the page from the remote. Each remote also runs on
its own and serves its Module Federation entry points, e.g.
`http://localhost:3001/mf-manifest.json` and `http://localhost:3002/mf-manifest.json`.

## Production setup

```sh
C="docker compose -f infra/compose.yaml"
$C up --build --wait                                        # shell + API, http://localhost:8080
CATALOG_VERSION=1.0.0 $C run --rm --build release-catalog   # publish a version (not live yet)
PORTAL_VERSION=1.0.0 $C run --rm --build release-portal
$C run --rm registry set catalog=1.0.0 developerPortal=1.0.0   # go live
node infra/scripts/smoke.mjs                                # routing and cache headers
```

The shell and each remote are released separately ([ADR 0001](docs/adr/0001-versioned-remote-releases.md)).
A remote version is published once into `/remotes/<name>/<version>/` and never changes;
`/registry.json` says which version is live. **Deploy** = publish a new version, then
`registry set catalog=1.1.0`. **Rollback** = `registry set catalog=1.0.0`. Neither rebuilds nor
restarts anything: the next page load picks it up. `registry set` refuses unpublished versions,
and publishing an existing version fails.

One nginx origin (`infra/nginx/default.conf`) serves everything, so nothing needs CORS and no
bundle contains a host name:

| Path                           | What                                        | Cache                   |
| ------------------------------ | ------------------------------------------- | ----------------------- |
| `/registry.json`               | which version of each remote is live        | `no-store`              |
| `/remotes/<name>/<version>/**` | a remote build, never changed once deployed | 1 year, `immutable`     |
| `/*.[contenthash].js`          | shell chunks                                | 1 year, `immutable`     |
| `/`, `/main.js`, routes        | the shell's entry points                    | `no-cache` (revalidate) |
| `/api/*`                       | proxied to the mock API container           | —                       |

The version is part of every remote path, so even a remote's `mf-manifest.json` and
`remoteEntry.js` are cached for good. CI builds the images, releases both remotes, runs the
smoke test, then deploys and rolls back the catalog on the running setup
(`.github/workflows/docker.yml`, `infra/scripts/deploy-scenario.sh`).

## Public demo

On Cloudflare Workers ([ADR 0002](docs/adr/0002-public-demo-on-cloudflare.md)): the shell as
static assets, published remote versions and the registry in Workers KV, and a Worker
implementation of the mock API's contract with its keys in a Durable Object, all on one origin
(`infra/cloudflare`): [integrations-hub.iuliiabykanova.workers.dev](https://integrations-hub.iuliiabykanova.workers.dev).

- **Every commit on `main`**: `.github/workflows/deploy-demo.yml` runs after the Docker
  workflow passed. It deploys the shell, then releases each remote whose sources changed and
  makes it live, then runs the smoke and e2e tests on the demo; if they fail, the remotes go back
  to their previous versions. An automatic version is the commit that last changed the remote,
  e.g. `/remotes/catalog/739a7e73bebc/` ([ADR 0006](docs/adr/0006-automatic-remote-releases.md)).
- **Release a remote by hand**: Actions → "Release remote" (remote, version). Published, not
  live yet.
- **Deploy or roll back by hand**: Actions → "Switch remote versions", e.g. `catalog=1.1.0`,
  then `catalog=1.0.0`. Only published versions are accepted; nothing is rebuilt. A switch
  reaches every location within about a minute (KV), and the workflow checks it in a browser.
  A version switched away from is not brought back automatically: a rollback holds until the
  remote changes again.

## End-to-end tests

```sh
pnpm e2e                                      # starts `pnpm dev`, tests it, stops it
E2E_BASE_URL=http://localhost:8080 pnpm e2e   # tests a running setup, e.g. the Docker one
```

Playwright drives the installed Google Chrome (`channel: 'chrome'`), so no browser download.
The tests find elements by role and by the texts in the apps' own locales, and simulate
failures in the browser (`page.route`), so the same tests run on the dev servers and on the
production setup: navigation and deep links, the shared language switch, the API key flow
(create, copy, revoke), a remote that is down and an API call that fails, both recovered with
"Try again". In CI they run against the Docker setup, and the deploy scenario checks in the
browser which catalog version is live after a deploy and after a rollback
(`e2e/tests/live-version.spec.ts`).

## Measurements

`pnpm measure` builds the apps with and without shared singletons, then measures JavaScript per
step of a user journey and LCP of remote routes on a throttled connection
([results and method](docs/measurements.md)). In short: sharing makes the shell 13 KB (gzip)
heavier and every remote route about 25 % lighter, but its main reason is correctness: without
the singletons the remotes do not work. Requesting the registry and the manifest early, in parallel
with the shell's chunks, cut the LCP of remote routes by about 240 ms (2.46 → 2.22 s on
`/catalog`).

## How remotes are loaded

- The shell is built without knowing its remotes. `infra/registry.json` maps each remote to
  the URL of its `mf-manifest.json`; changing that URL redeploys or rolls back a remote
  without rebuilding the shell.
- The first visit to a remote route fetches the registry, registers the remotes with the
  Module Federation runtime and loads the exposed page (`catalog/CatalogPage`). On a deep link
  to such a route the shell's entry requests the registry and the remote's manifest early, while
  the shell's own chunks are still loading. A remote can also expose a small prefetch module
  (`catalog/prefetch`) that the shell loads in parallel with the page: it starts the page's API
  request while the page's code is still loading. What to request stays the remote's business.
- `packages/mf-shared` is the one list of shared singletons (react, react-dom, i18next,
  react-i18next) for both Webpack and Vite. Apps pin exact versions; the federation contract
  only requires the same major (`requiredVersion: ^<major>.0.0`). Why these and no others:
  [ADR 0005](docs/adr/0005-shared-dependencies.md). `pnpm test` fails if the apps' versions of a
  shared package differ.
- Remotes call the API on a relative `/api` URL. On the shell's page that is the shell's
  origin, standalone it is the remote's own; every dev server proxies `/api` to
  `apps/mock-api` (:3003), as nginx will in production. No API URL is built into a bundle,
  and no CORS is needed. The catalog loads its services from `GET /api/services`.
- Each remote adds its own i18n namespace to the shell's shared i18next instance, so the
  shell's language switch covers it.
- The developer portal keeps its state in its own Redux store. Redux Toolkit and react-redux
  are not shared: the store and its `Provider` stay inside the exposed component, so the shell
  renders a plain React component and knows nothing about Redux. Keys and usage are RTK Query
  cache entries; revoking a key is optimistic. Creating one is a plain thunk instead of a
  mutation, so the one-time secret never enters the store or an action.
- Remotes talk to each other through typed events on `window` (`packages/event-bus`,
  [ADR 0003](docs/adr/0003-events-between-remotes.md)), not through a shared store or module.
  The developer portal announces `apiKey:created` and `apiKey:revoked` once the server confirmed
  them; the shell shows its own notification. Neither knows the other's code: each bundles its
  own copy of the bus, and the event types, with a `version`, are the contract.

## When a remote fails

A broken remote must not take the shell down with it
([ADR 0004](docs/adr/0004-remote-failure-handling.md)).

- **Timeout and retry.** Each load attempt (registry + remote entry + exposed module) is
  limited to 8 s. Temporary failures (network, server down, timeout) are retried twice, after
  0.5 s and 1.5 s. Contract errors (a malformed registry, a module without a default
  component) are not retried, since retrying cannot fix them.
- **Contained fallback.** A remote route (`remoteRoute()` in `apps/shell/src/remotes`) loads
  its remote in a route loader and has its own error boundary. A failed load or a crash while
  the remote renders replaces only that route: the header and navigation keep working, and
  the fallback explains what happened (timeout, unavailable, broken, crashed).
- **Retry without a reload.** "Try again" navigates to the same URL; react-router reruns the
  loader of a route that has no data, and the Module Federation runtime has already dropped
  the failed download from its cache.
- **Shell errors.** An error in the shell itself is caught by the root error page, which
  offers a full page reload.
- **Errors are never cached.** Remote files are cached for a year as `immutable`, but a 404
  is sent with `no-store`: otherwise the browser would keep it after the file appears, and
  neither retries nor a reload would reach the server again.

The remote is loaded in a `loader`, not in `lazy`: in react-router 8.5.1 a route whose `lazy`
rejected keeps it and is left out of rendering together with its error boundary, so the user
would get an empty page instead of the fallback.

Known limitation: if a remote's async chunk (not its entry) fails, the browser may cache the
failed `import()`, and only a page reload helps.

Checks (the same ones CI runs): `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

## Structure

```
integrations-hub/
├─ apps/
│  ├─ shell/              # host app: routing, layout, runtime remote loading
│  ├─ catalog/            # Vite remote: services showcase
│  ├─ developer-portal/   # Webpack remote: API keys, usage (Redux Toolkit)
│  └─ mock-api/           # Fastify mock backend, in-memory data
├─ packages/
│  ├─ contracts/          # API types only, no runtime code
│  ├─ event-bus/          # typed events between remotes, over window events
│  └─ mf-shared/          # single source of truth for shared deps
├─ infra/                 # registry.json; nginx, Docker; cloudflare/: the public demo's Worker
├─ e2e/                   # Playwright scenarios; measure/: bundle size and LCP
└─ docs/
   ├─ adr/                # architecture decision records
   ├─ measurements.md     # shared vs not shared, LCP of remote routes
   └─ pitfalls.md         # traps met along the way: cause, fix, upstream status
```
