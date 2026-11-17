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

The catalog also runs on its own and serves its Module Federation entry points:
`http://localhost:3001/remoteEntry.js` and `http://localhost:3001/mf-manifest.json`.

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
│  └─ mf-shared/          # single source of truth for shared deps              (planned)
├─ infra/                 # nginx, Docker, registry.json                        (planned)
├─ e2e/                   # Playwright scenarios                                (planned)
└─ docs/adr/              # architecture decision records                       (planned)
```
