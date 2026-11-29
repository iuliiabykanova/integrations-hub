# ADR 0001: Remotes are released as immutable versioned folders, switched by the registry

- Status: accepted
- Date: 2026-11-29

## Context

The point of splitting the hub into a shell and remotes is that each team ships on its own
schedule. That only holds if a remote can be deployed, and rolled back, without rebuilding or
restarting the shell, and without other remotes noticing.

What we already had:

- The shell learns where remotes live at runtime from `/registry.json`
  (`apps/shell/src/remotes/registry.ts`); nothing about remotes is built into it.
- Remotes are static files: a Module Federation manifest, `remoteEntry.js`, chunks. The mock API
  is the only server-side part.
- Browsers and caches must never mix files of two remote versions, and a rollback must take
  effect on the next page load, not after caches expire.

## Decision

1. **Each remote build is published once, into its own folder**:
   `/remotes/<name>/<version>/`. A published folder is never changed. Publishing an existing
   version fails (`infra/scripts/publish-remote.mjs`), and the folder appears atomically (copy
   to a temporary folder, then rename).
2. **`/registry.json` is the only switch.** It points each remote at one published version.
   `infra/scripts/registry.mjs set catalog=1.1.0` refuses versions that are not published and
   writes the file atomically. A deploy is `set` to a new version, a rollback is `set` to an
   old one.
3. **Caching follows from immutability**: everything under `/remotes/` is cached for a year as
   `immutable`, including `mf-manifest.json` and `remoteEntry.js`, because the version is in the
   path. `/registry.json` is `no-store`. The shell's entry points are revalidated
   (`infra/nginx/default.conf`).
4. **One origin** serves the shell, the remotes, the registry and the proxied API, so there is no
   CORS and no host name in any bundle.
5. **In the Docker setup** the folders and the registry live in named volumes (`remotes`,
   `registry`), like a CDN bucket. The `web` image contains the shell only. Releasing and
   switching are one-off jobs (`release-catalog`, `release-portal`, `registry` in
   `infra/compose.yaml`). CI runs publish → deploy → rollback against a live nginx and checks
   that the web container was not restarted (`infra/scripts/deploy-scenario.sh`).

## Consequences

- Deploy and rollback are a one-line change of `registry.json`, take effect on the next page
  load, and need no rebuild, restart or cache purge. Old versions stay available for rollback.
- Long caching is safe for every remote file. A user who loaded the page before a deploy keeps
  a consistent old version until the next load: files of two versions are never mixed.
- Storage grows with every release; old versions need a retention policy (not implemented: the
  volume only grows).
- **Bundler difference.** The developer portal (Webpack, `publicPath: 'auto'`) resolves chunks
  from wherever its `remoteEntry.js` was loaded, so one build can be published under any version.
  The catalog (Vite) bakes an absolute `base` into the build (`CATALOG_BASE`), so it is built per
  version; `publish-remote.mjs` rejects a build whose `publicPath` does not match the target
  folder.
- The registry is global: every user gets the same versions. Canary or per-user versions would
  need a registry per segment (out of scope).
- A wrong registry entry is caught before it goes live (unpublished versions are refused); a
  remote that is published but broken is contained by the shell's error boundary and fallback.

## Alternatives considered

- **A container (or server) per remote, routed by a gateway.** Closer to back-end
  microservices, but a rollback through the registry would need old containers kept running,
  and it adds runtime parts for what is static content.
- **Remotes in the web image, one image per release of anything.** Simple, but every remote
  release rebuilds and restarts the shell's container, which is exactly the coupling the
  registry exists to remove.
- **Unversioned remote paths (`/remotes/catalog/remoteEntry.js`) with short caching.** Rollback
  would mean redeploying old files over new ones, caches could serve a mix of versions, and
  every page load would revalidate remote entry files.
