# integrations-hub

[![CI](https://github.com/iuliiabykanova/integrations-hub/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/iuliiabykanova/integrations-hub/actions/workflows/ci.yml)

Micro-frontend reference architecture: Module Federation, Webpack + Vite, runtime remote registry, resilient loading.

## Status

Work in progress. See the [issues](../../issues) for the current roadmap.

## Planned structure

```
integrations-hub/
├─ apps/
│  ├─ shell/              # host app: routing, layout, runtime remote loading   (planned)
│  ├─ catalog/            # Vite remote: services showcase                      (planned)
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
