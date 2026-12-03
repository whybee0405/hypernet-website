# syntax=docker/dockerfile:1.7

# Debian slim rather than Alpine on purpose: both sharp (image processing) and
# @libsql/client (SQLite) ship native bindings, and the glibc builds are the
# well-trodden path for them.
ARG NODE_VERSION=22-slim

# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION} AS base

WORKDIR /app
ARG NODE_OPTIONS=--max-old-space-size=1536
ENV NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=${NODE_OPTIONS}

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# ---------------------------------------------------------------------------
FROM base AS deps

COPY package.json package-lock.json ./
# The CMS client is vendored as a tarball so the build needs no registry login.
COPY vendor ./vendor
# Dev dependencies (TypeScript, Tailwind) are needed to build.
RUN npm ci --include=dev

# ---------------------------------------------------------------------------
FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Inlined into the client bundle at build time, so it has to be correct here
# and not only at runtime.
ARG NEXT_PUBLIC_SERVER_URL=http://localhost:3060
ENV NEXT_PUBLIC_SERVER_URL=${NEXT_PUBLIC_SERVER_URL}
ENV NODE_ENV=production

# Prerendering reads the live content from the CMS. ops/deploy.sh starts the
# CMS first and runs the builder container on the hypernet_net network;
# --network=host puts this one step in that container's network so `cms`
# resolves (the builder is created with the network.host entitlement). It fails
# fast with a clear message rather than prerendering hollow pages when the CMS
# cannot be reached. Nothing from the CMS is secret: the build reads published
# content only, with no key.
ARG CLOUDIA_URL=http://cms:8787
RUN --network=host set -eu; \
  CLOUDIA_URL="$CLOUDIA_URL" node -e "fetch(process.env.CLOUDIA_URL + '/api/health').then(r => { if (!r.ok) throw new Error('status ' + r.status) }).catch(e => { console.error('The build reads content from the CMS at ' + process.env.CLOUDIA_URL + ' and cannot reach it (' + e.message + '). Start it first: ops/deploy.sh does.'); process.exit(1) })"; \
  CLOUDIA_URL="$CLOUDIA_URL" npm run build

# ---------------------------------------------------------------------------
FROM base AS runner

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    OPTIMIZED_MEDIA_DIR=/app/.optimized-media

# Next's standalone output, which carries only the traced dependencies.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

# WebP cache for /optimized-media. Owned by node here so the named volume
# mounted over it starts out writable.
RUN mkdir -p /app/.optimized-media && chown node:node /app/.optimized-media

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
