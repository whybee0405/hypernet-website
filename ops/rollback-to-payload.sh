#!/usr/bin/env bash
# Put the Payload site back, as it ran before the CloudIA CMS cutover.
#
# Works while the rollback window is open (docs/CLOUDIA-CMS.md): it needs the
# image saved as hypernet-website:payload-rollback, the untouched Payload volumes
# hypernet_db-data and hypernet_media-data, the git tag pre-cloudia-cms and the
# nginx file saved at cutover. Content and enquiries entered in CloudIA CMS after
# the cutover are NOT carried back; export them from the dashboard first.
#
# The CMS container is stopped, not removed, and its volume is kept.
set -euo pipefail
cd /var/www/html
exec 9>/var/www/html/.deploy.lock
flock -n 9 || { echo 'A deployment is running'; exit 1; }

docker image inspect hypernet-website:payload-rollback >/dev/null
docker volume inspect hypernet_db-data hypernet_media-data >/dev/null
[ -f /etc/nginx/sites-available/hypernet.before-cloudia ] || { echo 'Saved nginx config missing'; exit 1; }
[ -f /etc/nginx/conf.d/hypernet-security.conf.before-cloudia ] || { echo 'Saved nginx limits missing'; exit 1; }

workdir="$(mktemp -d)"
git show pre-cloudia-cms:compose.yaml > "$workdir/compose.yaml"
git show pre-cloudia-cms:compose.override.yaml > "$workdir/compose.override.yaml"

docker compose stop web cms
docker tag hypernet-website:payload-rollback hypernet-website:local
# The old compose runs the seed service from hypernet-website-seed:local; it
# only migrates (already applied) and leaves the seeded database alone.
docker compose -p hypernet --project-directory /var/www/html \
  -f "$workdir/compose.yaml" -f "$workdir/compose.override.yaml" up -d --no-build web

sudo cp /etc/nginx/sites-available/hypernet.before-cloudia /etc/nginx/sites-available/hypernet
sudo cp /etc/nginx/conf.d/hypernet-security.conf.before-cloudia /etc/nginx/conf.d/hypernet-security.conf
sudo nginx -t
sudo systemctl reload nginx
echo 'Payload site restored. Check https://hypernet.co.za/ and /admin.'
