# Local setup guide

This is the detailed version of the README's "Run locally" section. Run everything from
`apps/app/` with **pnpm**.

## 1. Prerequisites

- Node.js 20+ (the repo is developed on Node 24)
- pnpm 12 (`packageManager` is pinned in `package.json`)
- No external accounts are required for local development.
  - MongoDB runs locally through `mongodb-memory-server` (`pnpm db:dev`).
  - Emails are written to `.dev-mail/`.
  - Uploads go to `public/uploads/`.
  - Billing pages work but say billing isn't set up without Dodo keys.

## 2. Install

```bash
cd apps/app
pnpm install
cp .env.example .env.local
```

Set at least one secret in `.env.local`:

```bash
AUTH_SECRET="$(openssl rand -base64 32)"
MONGODB_URI="mongodb://127.0.0.1:27017/quoteasily"
```

`NEXT_PUBLIC_APP_URL=http://localhost:3001` is useful for links in emails and version snapshots.

## 3. Run

```bash
# terminal 1
pnpm db:dev          # local MongoDB 8.2 on :27017, data in .mongo-data/

# terminal 2
pnpm dev             # http://localhost:3001
```

Then sign up at `/signup` and complete onboarding. The trade pack seeds the price book, assemblies
and one template for each trade you pick.

## 4. Email, uploads and billing

### Email

- With `RESEND_API_KEY` set, email is sent through Resend. A live key with `example.com` recipients
  is rejected by Resend; use a real test address or the dev outbox.
- Without a key (or with `DEV_FALLBACKS=1`), email is written to `.dev-mail/` as `.html` files plus
  attachments.
- `DEV_FALLBACKS` must never be set in production.

### Uploads

- With `S3_*` set, the browser uploads directly to the bucket with a presigned PUT.
- Otherwise uploads go through `/api/upload/local` (HMAC-signed, 5 minutes) and are served from
  `/uploads/*`. In dev they land in `public/uploads/`.

### Billing

Copy the five `DODO_*` variables from `.env.example`. Use a `dodo_test_` key locally; a live key
charges real cards. Without them, the Billing page explains billing isn't configured. The webhook
is `POST /api/payments/webhook`.

## 5. Useful commands

| Command | What it does |
|---|---|
| `pnpm dev` | Next dev server on 3001 |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest, in-memory MongoDB per file |
| `pnpm e2e` | Playwright smoke test (see below) |
| `pnpm db:dev` | Local MongoDB |
| `pnpm seed` | Demo org (see warning) |
| `pnpm db:indexes` | Sync indexes; run after deploys that change models |
| `pnpm bench:db` / `pnpm bench` | Throwaway benchmark DB on 27027 and query benchmark |

## 6. Database safety

- `.env.local` points at Atlas in the owner's checkout. **Do not run `pnpm seed` or `pnpm e2e`
  without overriding `MONGODB_URI`**, or they will write to the Atlas database.
- For e2e, start the dev server with a local URI and the dev email fallback:

  ```bash
  MONGODB_URI=mongodb://127.0.0.1:27017/quoteasily-dev \
  RESEND_API_KEY= DEV_FALLBACKS=1 \
  NEXT_PUBLIC_APP_URL=http://localhost:3001 \
  pnpm dev

  E2E_BASE_URL=http://localhost:3001 pnpm e2e
  ```

- Tests start their own in-memory MongoDB; they never read `.env.local`.
- `pnpm bench:*` uses port 27027 and must never point at production.

## 7. What to check in the UI after a change

- 375px phone width: builder sticky bars, bottom tabs, sheets, the version list.
- Desktop: sidebar, page headers, two-column settings/invoice pages.
- Dark mode: the header toggle saves `localStorage.theme`.
- The "?" help sheet has an entry per route; update `src/lib/help.ts` when a page changes.

Known layout note: the base `SheetContent` has `data-[side=right]:w-3/4`. Editors that need the full
phone width add `data-[side=right]:w-full` explicitly (templates and assemblies do).

## 8. Docs map

- [FEATURES.md](FEATURES.md): what the product does
- [COMPETITORS.md](COMPETITORS.md): the research behind this pass
- [FEATURE-AUDIT.md](FEATURE-AUDIT.md): shipped vs standard, gaps and priorities
- [API.md](API.md): server actions, route handlers, webhooks, errors
- [WORKFLOWS.md](WORKFLOWS.md): end-to-end flows and the manual QA checklist
- [PLAN.md](PLAN.md): architecture and schema map
- [ASSUMPTIONS.md](ASSUMPTIONS.md): product/technical decisions and deferrals
- [DEPLOY.md](DEPLOY.md): production deployment (PM2 + nginx)

## 9. Production

No new environment variables or indexes were added by the 2026-12-14 templates/assemblies/version
pass. Deploy as usual:

```bash
bash scripts/deploy.sh   # on the server, as deploy
```

The deploy script builds both apps, reloads PM2, checks `/api/health`, and rolls back on failure.
