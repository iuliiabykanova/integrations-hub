# integrations-hub

[![CI](https://github.com/iuliiabykanova/integrations-hub/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/iuliiabykanova/integrations-hub/actions/workflows/ci.yml)

Micro-frontend reference architecture: Module Federation, Webpack + Vite, runtime remote registry, resilient loading.

## Status

Work in progress. See the [issues](../../issues) for the current roadmap.

## Getting started

Requires Node 24 (see `.nvmrc`) and pnpm (version pinned in `package.json`).

```sh
pnpm install
pnpm dev     # shell at http://localhost:3000, catalog remote at http://localhost:3001
```

Open `http://localhost:3000/catalog`: the shell reads `infra/registry.json` at runtime and
loads the catalog page from the catalog remote. The catalog also runs on its own and serves
its Module Federation entry points: `http://localhost:3001/remoteEntry.js` and
`http://localhost:3001/mf-manifest.json`.

## How remotes are loaded

- The shell is built without knowing its remotes. `infra/registry.json` maps each remote to
  the URL of its `mf-manifest.json`; changing that URL redeploys or rolls back a remote
  without rebuilding the shell.
- The first visit to a remote route fetches the registry, registers the remotes with the
  Module Federation runtime and loads the exposed page (`catalog/CatalogPage`).
- `packages/mf-shared` is the one list of shared singletons (react, react-dom, i18next,
  react-i18next) for both Webpack and Vite. Apps pin exact versions; the federation contract
  only requires the same major (`requiredVersion: ^<major>.0.0`).
- The catalog adds its own i18n namespace to the shell's shared i18next instance, so the
  shell's language switch covers it.

Checks (the same ones CI runs): `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

## Structure

```
integrations-hub/
├─ apps/
│  ├─ shell/              # host app: routing, layout, runtime remote loading   (in progress)
│  ├─ catalog/            # Vite remote: services showcase                      (in progress)
│  ├─ developer-portal/   # Webpack remote: API keys, usage (Redux Toolkit)     (planned)
│  └─ mock-api/           # Node mock backend                                   (planned)
├─ packages/
│  ├─ contracts/          # shared types only                                   (planned)
│  ├─ event-bus/          # typed cross-remote events                           (planned)
│  └─ mf-shared/          # single source of truth for shared deps
├─ infra/                 # registry.json; nginx, Docker                        (in progress)
├─ e2e/                   # Playwright scenarios                                (planned)
└─ docs/adr/              # architecture decision records                       (planned)
```
