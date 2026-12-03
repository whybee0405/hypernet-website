#!/usr/bin/env bash
# Build and start hypernet.co.za: the CloudIA CMS container, then the site.
#
# The site's build prerenders every page from the CMS, so the CMS starts first
# and the BuildKit builder runs on the hypernet_net network to reach it at
# http://cms:8787. The builder is capped (BUILDER_MEMORY, BUILDER_CPUS) so a
# build cannot starve the running site on this 1 vCPU / 2 GB server, and it is
# stopped again afterwards to free its memory. Its single build step at a time
# comes from ops/buildkitd.toml.
#
# The running site stays up during the build; the only interruption is the
# web container's restart at the end, a few seconds.
set -euo pipefail
cd /var/www/html
exec 9>/var/www/html/.deploy.lock
flock -n 9 || { echo 'Another deployment is running'; exit 1; }
set -a
source .env
set +a

BUILDER=hypernet-limited
# The same budget the builder had before (DEPLOYMENT.md). All containers also
# share docker-workload.slice, capped at 1300 MiB RAM, so these are ceilings.
BUILDER_MEMORY="${BUILDER_MEMORY:-1100m}"
BUILDER_SWAP="${BUILDER_SWAP:-3500m}"
BUILDER_CPUS="${BUILDER_CPUS:-0.65}"

[ -f cloudia/cms.env ] || { echo 'cloudia/cms.env is missing: copy cloudia/cms.env.example and fill it in.'; exit 1; }
[ -n "${HYPERNET_CLOUDIA_WEBHOOK_SECRET:-}" ] || { echo 'HYPERNET_CLOUDIA_WEBHOOK_SECRET is missing from .env.'; exit 1; }
export CLOUDIA_CMS_VERSION="$(tr -d '[:space:]' < cloudia/cms-version)"

# The CMS writes backups as uid 1000; Docker would create a missing bind mount as root.
mkdir -p cms-backups
if [ "$(stat -c %u cms-backups)" != 1000 ]; then sudo chown 1000:1000 cms-backups; fi

echo "Starting CloudIA CMS ${CLOUDIA_CMS_VERSION}"
docker compose up -d --wait --wait-timeout 120 cms

# (Re)create the builder on hypernet_net, allowed to run the one build step that
# reads the CMS in its own network (RUN --network=host in the Dockerfile), when
# it is missing or was made without either.
builder_info="$(docker buildx inspect "$BUILDER" 2>/dev/null || true)"
if ! grep -q 'network="hypernet_net"' <<<"$builder_info" || ! grep -q 'allow-insecure-entitlement network.host' <<<"$builder_info"; then
  docker buildx rm "$BUILDER" >/dev/null 2>&1 || true
  cpu_quota="$(awk -v c="$BUILDER_CPUS" 'BEGIN { printf "%d", c * 100000 }')"
  docker buildx create --name "$BUILDER" --driver docker-container \
    --driver-opt network=hypernet_net \
    --driver-opt "memory=$BUILDER_MEMORY" \
    --driver-opt "memory-swap=$BUILDER_SWAP" \
    --driver-opt cpu-period=100000 \
    --driver-opt "cpu-quota=$cpu_quota" \
    --buildkitd-config ops/buildkitd.toml \
    --buildkitd-flags '--allow-insecure-entitlement network.host' >/dev/null
fi

trap 'docker buildx stop "$BUILDER" >/dev/null 2>&1 || true' EXIT
docker buildx build --builder "$BUILDER" --allow network.host --load --target runner \
  --build-arg "NEXT_PUBLIC_SERVER_URL=$HYPERNET_PUBLIC_URL" \
  --build-arg CLOUDIA_URL=http://cms:8787 \
  --build-arg 'NODE_OPTIONS=--max-old-space-size=1024' \
  --tag hypernet-website:local .
docker buildx stop "$BUILDER"

# --remove-orphans takes away the exited Payload seed container. It never removes volumes.
docker compose up -d --no-build --remove-orphans --wait --wait-timeout 180
docker compose ps
