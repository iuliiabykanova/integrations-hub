# syntax=docker/dockerfile:1
#
# Production images of the integrations hub, built from the repository root by
# infra/compose.yaml. The shell and each remote are built and shipped separately
# (docs/adr/0001-versioned-remote-releases.md):
#
#   web              nginx with the shell only; remotes and the registry come from volumes
#   api              the mock API, run from TypeScript sources by Node's type stripping
#   release-catalog  one-off job: publishes a catalog build as a new version
#   release-portal   one-off job: publishes a developer portal build as a new version
#   registry         one-off job: shows or switches the live versions (deploy, rollback)
#
# Base images are pinned to exact tags; bump them on purpose, like any dependency.
ARG NODE_IMAGE=node:24.19.0-alpine3.24
ARG NGINX_IMAGE=nginxinc/nginx-unprivileged:1.30.6-alpine3.24

# --- deps: the workspace's node_modules, cached until a manifest or the lockfile changes ---
FROM ${NODE_IMAGE} AS deps
WORKDIR /repo
# pnpm comes from the "packageManager" field (exact version and hash) through corepack.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/shell/package.json apps/shell/
COPY apps/catalog/package.json apps/catalog/
COPY apps/developer-portal/package.json apps/developer-portal/
COPY apps/mock-api/package.json apps/mock-api/
COPY packages/contracts/package.json packages/contracts/
COPY packages/mf-shared/package.json packages/mf-shared/
RUN pnpm install --frozen-lockfile

# --- one build per app: a remote release does not rebuild the shell, and the other way round ---
FROM deps AS build-shell
COPY . .
RUN pnpm --filter @integrations-hub/shell build

FROM deps AS build-catalog
ARG CATALOG_VERSION
COPY . .
# Vite bakes an absolute base into the build, so the catalog is built for one version folder.
RUN CATALOG_BASE="/remotes/catalog/${CATALOG_VERSION}/" pnpm --filter @integrations-hub/catalog build

FROM deps AS build-portal
COPY . .
# Webpack with publicPath 'auto' resolves chunks from wherever remoteEntry.js was loaded: the
# same build can be published under any version.
RUN pnpm --filter @integrations-hub/developer-portal build

# --- web: long-running, non-root ---
FROM ${NGINX_IMAGE} AS web
COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY infra/nginx/headers.conf /etc/nginx/snippets/headers.conf
COPY --from=build-shell /repo/apps/shell/dist/ /usr/share/nginx/html/

# --- api: long-running, non-root; only the mock API and its production dependencies ---
FROM deps AS api-deploy
COPY apps/mock-api/ apps/mock-api/
RUN pnpm --filter @integrations-hub/mock-api deploy --prod /out

FROM ${NODE_IMAGE} AS api
ENV NODE_ENV=production
# Listen on all interfaces inside the container; compose does not publish this port.
ENV HOST=0.0.0.0
ENV PORT=3003
WORKDIR /app
COPY --from=api-deploy /out/ ./
USER node
EXPOSE 3003
CMD ["node", "src/server.ts"]

# --- one-off jobs that write into the volumes (they run as root: Docker creates fresh named
# volumes owned by root; the files they write are world-readable for nginx) ---
FROM ${NODE_IMAGE} AS tools
WORKDIR /tools
ENV REMOTES_DIR=/srv/remotes
ENV REGISTRY_FILE=/srv/registry/registry.json
COPY infra/scripts/registry.mjs infra/scripts/publish-remote.mjs ./

FROM tools AS registry
ENTRYPOINT ["node", "registry.mjs"]
CMD ["show"]

FROM tools AS release-catalog
ARG CATALOG_VERSION
ENV RELEASE_VERSION=${CATALOG_VERSION}
COPY --from=build-catalog /repo/apps/catalog/dist/ /release/
CMD ["node", "publish-remote.mjs", "catalog", "/release"]

FROM tools AS release-portal
ARG PORTAL_VERSION
ENV RELEASE_VERSION=${PORTAL_VERSION}
COPY --from=build-portal /repo/apps/developer-portal/dist/ /release/
CMD ["node", "publish-remote.mjs", "developer-portal", "/release"]
