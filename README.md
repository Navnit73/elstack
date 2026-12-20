# Quoteasily

Electrical quoting and estimating software: count devices, add wire and materials, send an electrical quote from the phone and get it signed online.

This repo holds two independent Next.js projects. They share nothing at build time: each has its own package manager, lockfile, Next version and process.

| Path | What | Domain | Stack | Package manager | Dev port |
|---|---|---|---|---|---|
| `/` | Marketing site (SEO landing pages, pricing, legal pages) | quoteasily.com | Next 16, Tailwind v4 | npm | 3000 |
| [`apps/app/`](apps/app/README.md) | The SaaS app (quote builder, invoices, team, billing) | app.quoteasily.com | Next 15.5, MongoDB, Auth.js, Dodo Payments | pnpm | 3001 |

## Marketing site

```bash
npm install
cp .env.example .env.local   # only needed for the contact form
npm run dev                  # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run build` | Production build (must pass before deploy) |
| `npm run lint` | ESLint |
| `npm run check:pages` | Page cap (40), duplicate keywords, links and title lengths |

- All keyword page copy lives in `src/lib/landing/` (quoting, estimating and bidding); `src/lib/pages.ts` assembles it and one template (`src/app/[slug]/page.tsx`) renders each page. The site targets electrical contractors only.
- Trust and legal pages (about, contact, FAQ, privacy, terms) are listed in `src/lib/trust.ts`.
- A new root-level path must also be added to `KNOWN` in `src/proxy.ts`, or it returns 404.

## App

See [apps/app/README.md](apps/app/README.md) for setup, scripts and billing.

## Plans

| Plan | Price | Includes |
|---|---|---|
| Free | $0 | 10 quotes a month, 1 person, e-signature, branded PDFs, electrical takeoff, bid summary |
| Pro | $50/month | Unlimited quotes, automatic follow-ups, good/better/best options, invoices and receivables |
| Team | $79/month | Everything in Pro, up to 5 people with roles, reports, integrations |

Subscriptions are billed through Dodo Payments (merchant of record). Prices must match in three places: the Dodo products, `src/app/pricing/page.tsx` and `apps/app/src/app/(app)/settings/billing/BillingPanel.tsx`.

## Brand assets

The mark (a document with quote marks and a lightning badge) is one source image exported at every size both sites need: `icon.png`, `apple-icon.png` and `favicon.ico` in each `src/app/`, `public/logo.png` (PNG, for structured data and social cards) and `public/brand/logo.webp` here, and `apps/app/public/assets/` in the app. Regenerate them together.

## Deployment

Both projects run on one shared VPS with PM2 and nginx (no Docker). Every push to `main` runs the checks in GitHub Actions, then runs `scripts/deploy.sh` on the server (build both, reload PM2, health checks, automatic rollback). Secrets live only in `.env.production` on the server.

- `ecosystem.config.cjs`: the two PM2 processes
- `deploy/nginx/quoteasily.conf`: the nginx site
- Full runbook: [apps/app/docs/DEPLOY.md](apps/app/docs/DEPLOY.md)

Never commit `.env*` files other than `.env.example`.
# elstack
