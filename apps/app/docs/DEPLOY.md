# Deploying (quoteasily.com + app.quoteasily.com)

> The 2026-12-14 templates/assemblies/version-history pass added no environment variables,
> indexes or PM2/nginx changes. Deploy normally.

Both sites run on a **shared VPS** (36.50.82.106) next to other sites, with no Docker. Same pattern as the other sites there:

```
Internet ─▶ Cloudflare (proxied DNS) ─▶ nginx :80/:443 (Let's Encrypt via certbot)
             ├─ quoteasily.com      ─▶ pm2 "quoteasily-web"  127.0.0.1:3020 (marketing, Next 16 standalone)
             ├─ www.quoteasily.com  ─▶ 301 to quoteasily.com
             └─ app.quoteasily.com  ─▶ pm2 "quoteasily-app"  127.0.0.1:3021 (SaaS, Next 15 standalone)
                                       /uploads/* served by nginx from /var/www/quoteasily-uploads
             app ─▶ MongoDB Atlas (cluster "invoice", database "quote")
```

| What | Where (on the server) |
|---|---|
| Checkout | `/home/deploy/apps/quoteasily` (user `deploy`) |
| Secrets | `/home/deploy/apps/quoteasily/.env.production` (mode 600, never committed) |
| Processes | `ecosystem.config.cjs` at the repo root |
| Deploy script | `scripts/deploy.sh` |
| nginx | `/etc/nginx/sites-enabled/quoteasily.com`, a copy of `deploy/nginx/quoteasily.conf` |
| Uploads | `/var/www/quoteasily-uploads` |

Cloudflare proxies all three hostnames. Keep its SSL mode at **Full (strict)** (the origin has a real Let's Encrypt certificate) and don't force HTTPS for `/.well-known/acme-challenge/`, or certificate renewal (certbot's systemd timer, webroot) fails.

## Automatic deploys
Every push to `main` runs `.github/workflows/deploy.yml`: marketing lint, page checks and build, plus the app's full checks (`app-ci.yml`). If they pass, it SSHes in as `deploy` and runs `scripts/deploy.sh` from the commit being deployed. Run it by hand from the Actions tab with "Run workflow".

`scripts/deploy.sh` takes a lock, pulls, installs, builds both sites, reloads PM2 and checks `/` and `/api/health`. On any failure it puts back the previous commit and builds automatically. Each site restarts for a few seconds; the other sites on the server are never touched.

GitHub repository secrets (Settings → Secrets and variables → Actions):
- `HOST`: `36.50.82.106`
- `USERNAME`: `deploy`
- `SSH_KEY`: the private key whose public half is in `/home/deploy/.ssh/authorized_keys` (comment `github-actions-quoteasily`)

## Manual operations (as `deploy`)
```bash
cd ~/apps/quoteasily
bash scripts/deploy.sh                    # deploy origin/main
bash scripts/deploy.sh <sha-or-ref>       # deploy or roll back to a specific commit
FORCE=1 bash scripts/deploy.sh            # rebuild the same commit (after editing .env.production)
pm2 ls; pm2 logs quoteasily-app --lines 100
```
Changing `.env.production` needs a redeploy (`FORCE=1`): `NEXT_PUBLIC_*` is baked in at build time and PM2 reads the rest on reload.

## Environment (`.env.production`)
`NEXT_PUBLIC_APP_URL`, `AUTH_URL` (both `https://app.quoteasily.com`), `AUTH_COOKIE_DOMAIN=.quoteasily.com`, `AUTH_SECRET`, `MONGODB_URI`, `RESEND_API_KEY`, `EMAIL_FROM`, `UPLOAD_DIR=/var/www/quoteasily-uploads`, `CONTACT_TO_EMAIL` (used by the marketing site's contact form, together with `RESEND_API_KEY` and `EMAIL_FROM`), optional `GOOGLE_*`, `S3_*`, `UPSTASH_*`. `DEV_FALLBACKS` must stay unset; the deploy script refuses to run if it is set. A new app variable goes here and in `apps/app/.env.example`.

## First-time setup (already done once; for a new server)
1. As root: `install -d -o deploy -g deploy /var/www/quoteasily-uploads`; as `deploy`: `git clone https://github.com/Navnit73/Quoteasily.git ~/apps/quoteasily`, then create `.env.production`.
2. DNS: A records for `quoteasily.com`, `www.quoteasily.com`, `app.quoteasily.com` → the server IP.
3. Certificate (needs DNS): `certbot certonly --webroot -w /var/www/html -d quoteasily.com -d www.quoteasily.com -d app.quoteasily.com`.
4. nginx: copy `deploy/nginx/quoteasily.conf` to `/etc/nginx/sites-available/quoteasily.com`, link it into `sites-enabled`, then `nginx -t && systemctl reload nginx` (reload is graceful; other sites keep serving).
5. Atlas → Network Access: allow the server IP.
6. First deploy: `bash scripts/deploy.sh`. PM2 already starts on boot (`pm2-deploy` service), and the deploy runs `pm2 save`.

## Services the app needs
- **Email (Resend):** verify the sending domain (SPF/DKIM), set `RESEND_API_KEY` and `EMAIL_FROM`.
- **Google login (optional):** redirect URI `https://app.quoteasily.com/api/auth/callback/google`.
- **Background jobs:** quote expiry and follow-up emails run hourly inside the app process (no cron). Keep a single app process.
- **Payments:** none (no Stripe).

## Backups
- Database: Atlas. The free tier has no automatic backups; use a paid tier or a scheduled `mongodump` before you have real customers.
- Uploads: copy `/var/www/quoteasily-uploads` off the server regularly (rsync or rclone).

## Smoke check after each deploy
Sign up, create a quote from a template, send it to yourself, open the link in a private window, accept it, and confirm the "accepted" email arrives.

## Security
- Use SSH keys; the `deploy` user has no sudo for this app.
- Both sites send HSTS (`preload`): keep every subdomain on HTTPS. The app and uploads send `X-Robots-Tag: noindex`.
