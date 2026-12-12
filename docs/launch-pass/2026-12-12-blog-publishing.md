# Blog publishing from the content workspace (2026-12-12)

## Done
- CloudIA CMS 2.2.0 released: Payload-shaped reads use the dashboard's Markdown parser (tables, images, nested lists). 742 tests passed, 1 skipped.
- Site: FAQ field, article address, table and image rendering, BlogPosting and FAQPage JSON-LD, "Hypernet Team" byline. Typecheck passed. Pushed to `main` and `cloudia-cms`.
- Publish scripts (content workspace): no reviewer needed where the site has no reviewer field, dotted SEO fields, table alt text, publish date sent. 37 tests passed.
- Security review (independent): one blocker (a heading line could freeze the CMS) and four smaller findings, fixed.
- Local end-to-end with the hosted PBX article on a throwaway CMS: draft and publish worked; page showed the tables, images, FAQ and JSON-LD.
- During the release, an unrelated local edit to cloudia-cms `AGENTS.md` was committed by mistake and reverted (PR 11). The edit is still in that folder, uncommitted.

## Not done
- **Not deployed.** No server login from this PC (both recorded accounts ask for a password).
- Phone-width visual check in real Chrome (the run got no permission answer in Studio). Check after deploy.
- Nothing was created, scheduled or published on the live site.

## Deploy
1. On the server: `cd /var/www/html && git pull --ff-only && ./ops/deploy.sh`. It needs to pull `ghcr.io/whybee0405/cloudia-cms:2.2.0` (registry login must be valid).
2. Compare the five live articles with `article-snapshots-2026-12-12/`.
3. In the content workspace rename `clients/hypernet/publish.pending.yaml` to `publish.yaml` and run `publish.mjs check` on the three jobs.
4. Studio, Settings → Websites: accept the changed publishing script (tokens for every client are held until then) and save the Hypernet token.

## Known and left
- Studio's Publish button still asks for a reviewer: the only option is "No named reviewer on this website", and nothing is written.
- Cancelling a schedule leaves the future date on the draft; publishing from the dashboard would show it.
- The CMS passes unsafe link and image addresses through on read; this site blocks both.
- cloudia.co.za can now move `cms-version` to 2.2.0.
