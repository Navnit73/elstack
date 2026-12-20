# Elstacks app (app.elstacks.com)

Phone-first electrical quoting and estimating: count devices, check margin, send a quote on site and get it accepted online. The app is set up for electrical contractors; onboarding loads the electrical price book, takeoff catalog and assemblies.

The quote builder has an electrical device takeoff (wire, conduit, boxes, plates, breakers, fittings and labor), price-book/assembly lines, quantity formulas, per-line markup, optional add-ons, good/better/best options, discounts, deposits, e-signature acceptance, follow-ups, a bid summary, printable estimate documents, invoices, receivables aging and statements. Templates and assemblies are editable libraries; every send is versioned and can be restored; quotes carry exclusions and warranty; customers can be imported from CSV.

## Run locally

```bash
cd apps/app
pnpm install
cp .env.example .env.local        # set AUTH_SECRET: openssl rand -base64 32
pnpm db:dev                        # terminal 1: local MongoDB 8.2 on :27017 (data in .mongo-data/)
# pnpm seed                        # optional demo data; only with a LOCAL MONGODB_URI (see docs/SETUP.md)
pnpm dev                           # terminal 2: http://localhost:3001
```

No external accounts are needed for development: emails land in `.dev-mail/`, uploads in `public/uploads/`. Billing is the one exception (see below); without it the app runs and the Billing page says billing isn't set up.

## Scripts

| Command                        | What it does                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| `pnpm dev`                     | Next.js dev server on port 3001                                                         |
| `pnpm build` / `pnpm start`    | Production build and server                                                             |
| `pnpm typecheck` / `pnpm lint` | TypeScript and ESLint                                                                   |
| `pnpm test`                    | Vitest unit + integration tests (spins up an in-memory MongoDB)                         |
| `pnpm e2e`                     | Playwright smoke test against a running app (`E2E_BASE_URL`; use a local DB)            |
| `pnpm db:dev`                  | Local MongoDB for development                                                           |
| `pnpm seed`                    | Demo electrical company with customers, quotes in each status and a partly paid invoice |
| `pnpm db:indexes`              | Create/update MongoDB indexes (run after deploys)                                       |

## Plans and billing

Free: 10 quotes a month, 1 person. Pro: unlimited quotes, follow-ups, good/better/best options, invoices. Team: Pro plus up to 5 people, Reports and Integrations. Limits live in `src/lib/limits.ts` and are enforced on the server only.

Subscriptions go through [Dodo Payments](https://docs.dodopayments.com):

- **Settings, Billing** (owners and admins): Upgrade opens Dodo checkout; switching between Pro and Team is prorated in place; Manage billing opens the Dodo customer portal (card, receipts, cancel). Free businesses' owners and admins also get an Upgrade button in the header.
- **Webhook** `POST /api/payments/webhook`: the only code that writes a business's `subscription`. It verifies the Standard Webhooks signature, matches the business by the `orgId` checkout metadata (then by subscription id) and ignores out-of-order events.
- Dodo's `past_due` grace period keeps access; `on_hold`, `paused`, `cancelled` and `expired` drop to Free limits. Downgrades never remove existing work.

| Variable                                | Value                                                    |
| --------------------------------------- | -------------------------------------------------------- |
| `DODO_PAYMENTS_API_KEY`                 | API key from the Dodo dashboard                          |
| `DODO_PAYMENTS_WEBHOOK_KEY`             | Signing secret of the webhook endpoint                   |
| `DODO_PAYMENTS_ENVIRONMENT`             | `live_mode` in production; anything else means test mode |
| `DODO_PRODUCT_PRO`, `DODO_PRODUCT_TEAM` | Product ids of the two subscriptions                     |

Use a `dodo_test_` key locally; a live key charges real cards. In the Dodo dashboard, the webhook endpoint is `https://app.elstacks.com/api/payments/webhook`, subscribed to the `subscription.*` events.

## Docs

- [docs/FEATURES.md](docs/FEATURES.md): feature specification (what exists, plans, roles, non-goals)
- [docs/SETUP.md](docs/SETUP.md): detailed local setup, email/uploads/billing, database safety
- [docs/WORKFLOWS.md](docs/WORKFLOWS.md): end-to-end flows and the manual QA checklist
- [docs/API.md](docs/API.md): server actions, route handlers, webhooks and error codes
- [docs/PLAN.md](docs/PLAN.md): folder structure, conventions and schemas
- [docs/COMPETITORS.md](docs/COMPETITORS.md): five-product competitor research and market standards
- [docs/FEATURE-AUDIT.md](docs/FEATURE-AUDIT.md): current features vs those standards, gaps and priorities
- [docs/RESEARCH.md](docs/RESEARCH.md): the original Phase 1 competitor research
- [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md): decisions made and what's deferred
- [docs/DEPLOY.md](docs/DEPLOY.md): VPS deployment (PM2 + nginx, auto-deployed by GitHub Actions), backups, operations
- [CHANGELOG.md](CHANGELOG.md): what shipped and a manual test checklist
