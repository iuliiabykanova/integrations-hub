# ADR 0002: The public demo runs on Cloudflare Workers, with remote versions in Workers KV

- Status: accepted
- Date: 2026-11-29

## Context

The project needs a public URL, and the production setup (`infra/compose.yaml`: nginx, volumes,
the Fastify mock API) only runs where Docker runs. Constraints for the demo:

- free, and no payment card: Render's free tier needs a verified card (declined), and so does
  Cloudflare R2;
- keep the release model of ADR 0001: immutable versioned remote folders, one registry file as
  the switch, deploy and rollback without rebuilding or restarting the shell;
- one origin for the shell, the remotes and the API, as in the Docker setup.

## Decision

1. **One Cloudflare Worker with static assets** (`infra/cloudflare`), not Pages: Cloudflare
   recommends Workers for new projects and lists Pages as the legacy workflow. The shell is the
   static assets (`not_found_handling = "single-page-application"`). `run_worker_first` sends
   only `/api/*`, `/remotes/*` and `/registry.json` to the Worker (`src/worker.ts`).
2. **Workers KV is the "remotes" and "registry" volumes**: `remotes/<name>/<version>/<file>` per
   file, the content type in the entry's metadata, and `registry.json`. No card is needed.
3. **The same release scripts.** `scripts/release.sh` builds a remote and uploads it with the
   checks of `infra/scripts/publish-remote.mjs`; `scripts/switch.sh` runs
   `infra/scripts/registry.mjs` on a temporary copy of the registry and of the requested
   manifests, then uploads the new registry. Manifests are uploaded last, so "manifest present"
   still means "published".
4. **The demo's API is a Worker implementation of the mock API's contract** (`src/api.ts`):
   Fastify does not run on Workers. It shares the seed data and key generation with
   `apps/mock-api`. Its API keys live in one **Durable Object** (`src/demoApi.ts`, SQLite-backed,
   on the free plan), not in KV: they change, and KV's reads are eventually consistent
   (docs/pitfalls.md #22). The object handles one request at a time with strongly consistent
   storage, so every read-modify-write is atomic. At most 50 keys: the demo is public.
5. **CI**: `deploy-demo.yml` deploys the shell after the Docker workflow passed on `main`, runs
   the first release if nothing is live, then the smoke test and the e2e tests against the demo.
   `release-remote.yml` and `switch-versions.yml` publish a version and switch to it (or back),
   then check the switch over HTTP and in a browser. (Since ADR 0006 `deploy-demo.yml` also
   releases changed remotes on its own; the two workflows stay for releases by hand.)

## Consequences

- A free, card-less public demo with the same deploy and rollback story as the Docker setup.
- **A switch takes up to about a minute to reach every location**: KV is eventually consistent
  and caches reads at the edge for at least 60 s. The switch workflow waits for it. Remote files
  are cached at the edge for a day, which is safe because they never change.
- **The demo API is a second implementation** of the contract. Unit tests check that it answers
  like the Fastify API (`src/api.test.ts` mirrors `apps/mock-api/src/app.test.ts`), and the same
  e2e suite runs against both. Its keys are consistent: every request goes to the same Durable
  Object.
- **A missing static file of the shell gets `index.html`** (SPA mode), not a 404 as with nginx.
  Remote files are served by the Worker and still get real 404s, which is what the Module
  Federation runtime relies on.
- Free-plan limits: about 1,000 KV writes a day bound releases; Durable Object writes for the
  demo API have their own, larger daily limit. A failed write is a 500 with the usual error shape.

## Alternatives considered

- **Render (Docker or Node) for the API**: the free tier sleeps after 15 minutes and, here,
  needed a card that was declined.
- **Cloudflare R2 instead of KV**: strongly consistent, closer to a CDN bucket, but needs a card.
- **Cloudflare Pages with Functions**: works, but Pages is the legacy path; Workers gets the new
  features (and `run_worker_first`).
- **Shipping all remote versions inside each deploy** (no KV): no extra storage, but every
  switch becomes a redeploy, which loses the point of the registry.
