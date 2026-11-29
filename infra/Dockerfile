# syntax=docker/dockerfile:1
#
# Production images of the integrations hub, built from the repository root:
#   docker compose -f infra/compose.yaml up --build
#
#   web  nginx: the shell, each remote in /remotes/<name>/<version>/, registry.json
#   api  node: the mock API, run from TypeScript sources by Node's type stripping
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

# --- build: every frontend, plus the registry pointing at the versions being built ---
FROM deps AS build
ARG CATALOG_VERSION=local
ARG PORTAL_VERSION=local
COPY . .
# The catalog (Vite) bakes its base path into the build. The portal (Webpack, publicPath
# 'auto') and the shell (publicPath '/') need nothing.
RUN CATALOG_BASE="/remotes/catalog/${CATALOG_VERSION}/" pnpm build
RUN node infra/scripts/write-registry.mjs \
      "catalog=${CATALOG_VERSION}" "developerPortal=${PORTAL_VERSION}" > registry.json

# --- web ---
FROM ${NGINX_IMAGE} AS web
ARG CATALOG_VERSION=local
ARG PORTAL_VERSION=local
COPY infra/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY infra/nginx/headers.conf /etc/nginx/snippets/headers.conf
COPY --from=build /repo/apps/shell/dist/ /usr/share/nginx/html/
COPY --from=build /repo/apps/catalog/dist/ /usr/share/nginx/html/remotes/catalog/${CATALOG_VERSION}/
COPY --from=build /repo/apps/developer-portal/dist/ /usr/share/nginx/html/remotes/developer-portal/${PORTAL_VERSION}/
COPY --from=build /repo/registry.json /usr/share/nginx/html/registry.json

# --- api: only the mock API and its production dependencies (fastify) ---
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
