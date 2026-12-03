# VPS deployment

Public origin: https://hypernet.co.za
Admin: https://hypernet.co.za/admin (CloudIA CMS)
Repository: /var/www/html

Content is managed in CloudIA CMS, which runs beside the site in its own
container. How it is wired, the cutover and the rollback are in
`docs/CLOUDIA-CMS.md`; read it before changing content models, nginx or the
deploy script. Secrets are in `.env` and `cloudia/cms.env` (mode 0600). Keep
both private and preserve them across updates. The public origin uses HTTPS with
a Let’s Encrypt certificate.

## Resource budget

The host has a persistent 4 GiB swap file. All Docker containers, Docker and
containerd share `docker-workload.slice`, capped at 75% of one CPU, 1300 MiB RAM
and 3 GiB swap. MemoryHigh is 1100 MiB. The BuildKit worker has one concurrent
build step, 1100 MiB RAM, 3500 MiB combined RAM/swap and 65% CPU. Runtime limits
(`compose.override.yaml`): web 640 MiB RAM, 1280 MiB combined RAM/swap and 60% CPU;
CMS 448 MiB RAM, 896 MiB combined and 50% CPU. Aggregate limits apply even if
multiple containers run together. These budgets reserve capacity for the host;
they do not guarantee responsiveness under every possible workload.

Container logs rotate at 10 MiB with three files. Content and uploads persist
in `hypernet_cms-data`. Never run `docker compose down -v` unless deliberately
deleting website content.

## Update

```bash
cd /var/www/html
git pull --ff-only
./ops/deploy.sh
```

The script starts the CMS, builds the site against it with the limited BuildKit
worker on `hypernet_net`, and starts Compose without any additional build. Local Dockerfile and .dockerignore
changes may need reconciliation if upstream changes the same files.

```bash
docker compose ps -a
docker compose logs --tail=100 web
docker stats --no-stream
systemctl status docker-workload.slice
```

## Back up

The CMS writes a consistent archive of its database and uploads to
`cms-backups/` every day and before every upgrade; take one on demand under
Configure → Backups or with `docker compose exec cms cloudia-cms backup`.
Copy `cms-backups/`, `.env` and `cloudia/cms.env` off this VPS: archives are
encrypted with `BACKUP_ENCRYPTION_KEY`, so keep that key elsewhere too.

An initial consistent snapshot and copy of `.env` are stored in the root-only
`/var/backups/hypernet` directory. This is a local snapshot, not an offsite backup.

Enquiries are saved in the CMS (Enquiries). Email notification needs the
`SMTP_*` settings in `cloudia/cms.env`, which are not set yet.

## Domain and HTTPS

DNS for hypernet.co.za and www.hypernet.co.za points to 41.222.37.130.
The canonical origin is https://hypernet.co.za. HTTP and HTTPS www requests
redirect to that origin, preserving the path and query string.

HYPERNET_PUBLIC_URL in `.env` is https://hypernet.co.za. Rebuild after changing
this value because Next.js embeds public URLs at build time.

Nginx configuration: /etc/nginx/sites-available/hypernet (enabled by symlink).
Nginx terminates TLS and proxies to the loopback-only app port 127.0.0.1:3060,
and `/admin/`, `/api/media/`, `/api/health` and the analytics beacon to the CMS
on 127.0.0.1:3061. Every other `/api/` path and `/hooks/` return 404. The proxy
settings for the CMS are in `/etc/nginx/snippets/hypernet-cms-proxy.conf`
(`ops/nginx/hypernet-cms-proxy.conf`).

Certificate and private key: /etc/letsencrypt/live/hypernet.co.za/.
The certificate covers both domain names. certbot.timer renews automatically;
the Nginx installer reloads the server after renewal. Keep ports 80 and 443
reachable for public traffic and HTTP certificate validation.

```bash
sudo certbot certificates
systemctl status certbot.timer
sudo certbot renew --dry-run
sudo nginx -t
```

The pre-HTTPS Nginx configuration is backed up at
/etc/nginx/sites-available/hypernet.pre-https. The previous environment is
stored privately at /var/backups/hypernet/env.pre-https.
