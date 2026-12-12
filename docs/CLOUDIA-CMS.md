# CloudIA CMS on hypernet.co.za

In December 2026 the site moved from Payload 3.91, which ran inside the Next app, to CloudIA CMS (2.1.1 at cutover; `cloudia/cms-version` has the current pin) in its own container. This file is the runbook: how it is wired, how it was cut over, how to roll back, and what is still open.

## How it is wired

| Piece | Where |
|---|---|
| Content models | `cloudia/cloudia.config.ts` (generated from the Payload schema, then edited). Locked in the dashboard; change them here and deploy. |
| Payload shapes the API returns | `cloudia/payload-shape.json`, `cloudia/payload-schema.json`, `cloudia/payload-profile.json` |
| Pinned CMS version | `cloudia/cms-version`; `compose.yaml` reads it through `CLOUDIA_CMS_VERSION` |
| CMS settings | `cloudia/cms.env` on the server (ignored by git), from `cloudia/cms.env.example` |
| CMS data | Docker volume `hypernet_cms-data` (SQLite and uploads), backups in `cms-backups/` |
| Site data layer | `src/lib/payload.ts` (name kept for now), reading `http://cms:8787` with `@cloudia-cms/client` from `vendor/` |
| Contact form | `src/actions/lead.ts` posts to the private `leads` form over the Docker network |
| Publish webhook | CMS calls `http://web:3000/hooks/revalidate`, signed with the site's secret (`HYPERNET_CLOUDIA_WEBHOOK_SECRET`) |
| Analytics | The browser beacon still posts to `/api/analytics-events`; the CMS records it. Reports are in the dashboard. |
| nginx | `ops/nginx/hypernet.conf`: `/admin/`, `/api/media/`, `/api/health` and `POST /api/analytics-events` go to the CMS on `127.0.0.1:3061`; the rest of `/api/` and all of `/hooks/` return 404 |

The CMS's Payload-compatible API would answer `GET /api/<model>` for every published entry without a key. That is why nginx forwards only the paths above.

Volumes you must not delete: `hypernet_cms-data`. During the rollback window also `hypernet_db-data` and `hypernet_media-data` (the Payload data).

## Resources

The server has 1 vCPU and 1.9 GB of RAM, and every container shares `docker-workload.slice` (1300 MiB RAM, 75% of the CPU; DEPLOYMENT.md). Limits are in `compose.override.yaml`: CMS 448 MB, web 640 MB, both ceilings. The build runs in a BuildKit builder capped at 1100 MiB and 65% CPU (`ops/deploy.sh`), which is stopped after each build. Taking Payload out of the app removed 348 packages, so builds are shorter and the web container is lighter.

## Deploying

```bash
cd /var/www/html
./ops/deploy.sh
```

It starts the CMS, builds the site against it on `hypernet_net`, then restarts the web container (a few seconds). The build stops with a clear message if the CMS cannot be reached, rather than prerendering empty pages.

## Cutover checklist (December 2026)

Run on the server, in order. Each step can stop the cutover; none of steps 1 to 5 changes what visitors see.

1. Tag the commit that was live: `git tag pre-cloudia-cms <live commit> && git push origin pre-cloudia-cms`.
2. Back up the Payload volumes and check the archive opens: `sudo tar -czf /var/backups/hypernet-payload-<date>.tgz -C /var/lib/docker/volumes hypernet_db-data hypernet_media-data && sudo tar -tzf … | head`. Copy it off the server.
3. Keep the running image and nginx file for rollback: `docker tag hypernet-website:local hypernet-website:payload-rollback`, `sudo cp /etc/nginx/sites-available/hypernet /etc/nginx/sites-available/hypernet.before-cloudia`.
4. Fill `cloudia/cms.env` (generate `FORM_SALT` and `BACKUP_ENCRYPTION_KEY` with `openssl rand`; store the encryption key off the server too), add `HYPERNET_CLOUDIA_WEBHOOK_SECRET` to `.env` (a random placeholder until step 8), then `export CLOUDIA_CMS_VERSION=$(cat cloudia/cms-version) && docker compose up -d --wait cms`.
5. Import from the live Payload, then compare every request the site makes:
   ```bash
   docker compose exec cms cloudia-cms import:payload --profile /app/site-config/payload-profile.json --report /tmp/import-report.json
   docker compose exec cms cloudia-cms verify:payload --profile /app/site-config/payload-profile.json --target http://127.0.0.1:8787
   ```
   Expected differences only: `thumbnailURL` (normalised differently by the checker) and `id` on the two globals. The site reads neither.
6. Install the nginx files: `ops/nginx/hypernet-cms-proxy.conf` to `/etc/nginx/snippets/`, `ops/nginx/security-limits.conf` over `/etc/nginx/conf.d/hypernet-security.conf` (saved first as `hypernet-security.conf.before-cloudia`), `ops/nginx/hypernet.conf` to `/etc/nginx/sites-available/hypernet`; `sudo nginx -t && sudo systemctl reload nginx`. The old Payload pages keep working: their images, `/api/media/file/…`, now come from the CMS under the same names, and the beacon goes to the CMS. Payload's own admin is no longer reachable from outside.
7. `./ops/deploy.sh`. The site now reads from CloudIA. Visitors see a few seconds of 502 while the web container restarts.
8. Create the owner: open the `First-run setup` link from `docker compose logs cms` (or `docker compose exec cms cloudia-cms admin:create <email>`). In Integrations set the webhook URL to `http://web:3000/hooks/revalidate`, copy the signing secret into `.env` as `HYPERNET_CLOUDIA_WEBHOOK_SECRET`, run `docker compose up -d web`, and send a test delivery: it must show 200.
9. Live checks, all on https://hypernet.co.za: every page in `src/content/seo.ts` returns 200; `/api/posts`, `/api/leads` and `/hooks/revalidate` return 404; `/api/media/file/<a file>` returns the image; a real enquiry through `/contact` reaches `/thank-you` and appears under Enquiries in the dashboard; a page view appears in Analytics; editing and publishing a test change shows on the site within seconds.

## Rolling back

`./ops/rollback-to-payload.sh` restores the Payload image, compose files and nginx config saved in step 3. Content and enquiries entered in CloudIA after the cutover are not carried back; export them from the dashboard first. The rollback window is two weeks from the cutover. After that, delete the Payload volumes, the `payload-rollback` image and the `hypernet-website-seed:local` image, and remove this section.

## Not done yet

- **Enquiry emails.** `SMTP_HOST` is empty, so enquiries are stored but nobody is notified. This was also true under Payload. The notify address in `cloudia.config.ts` (`info@hypernet.co.za`) is assumed and needs confirming.
- **Two-year enquiry deletion.** The privacy policy says website enquiries are deleted automatically after two years. Payload did that in a hook; CloudIA CMS 2.1.1 has no retention setting for forms. The oldest enquiry reaches two years in late 2028; this needs a CMS feature or a scheduled job before then.
- **Draft previews.** Next's draft mode and the Payload preview route are gone. Unpublished articles can be previewed from the CMS's preview links once the site reads them (`cms.preview(token)` in the client); not wired yet.
- **Editing experience.** Groups (`seo`, case study `quote`, parts of the home page) import as JSON fields, which is accurate but less friendly than Payload's forms. Converting them changes the API shape the pages read, so it is a separate change.
- **Old analytics.** The 709 Payload analytics events were not imported (it needs a Payload login). The report in the dashboard starts from the cutover. The `whatsappPlacement` detail is not kept by CloudIA's analytics.
- **Updates.** No updater sidecar, to keep the server's memory free. Upgrade by raising `cloudia/cms-version` and running `./ops/deploy.sh` (the CMS backs itself up before migrating).
- **File name.** `src/lib/payload.ts` and `src/payload-types.ts` keep their names so this change did not touch every page; rename them in a follow-up.
