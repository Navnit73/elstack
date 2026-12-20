# Elstacks app (apps/app → app.elstacks.com)

A phone-first electrical quoting and estimating SaaS: count devices, build the takeoff and quote, send it, the customer accepts online. The onboarding UI loads the electrical trade pack only; server code still carries the other packs for existing businesses and tests. Stack: Next.js 15.5 App Router, React 19, TypeScript strict, MongoDB/Mongoose 9, Auth.js v5 (beta), Zod 4, Tailwind v4, shadcn/ui (Base UI variant), TanStack Query, @react-pdf/renderer, Resend, S3/R2.

Use **pnpm** in this folder (never npm). Run every command from `apps/app/`.

## Commands

```bash
pnpm db:dev       # local MongoDB 8.2 on :27017, data in .mongo-data/ (no Atlas/Docker needed)
pnpm dev          # http://localhost:3001
pnpm seed         # demo org: demo@elstacks.com / demo-password (wipes and recreates that org)
pnpm typecheck && pnpm lint && pnpm test && pnpm build   # all must pass before you call work done
pnpm e2e          # Playwright smoke test; needs the app running (E2E_BASE_URL=http://localhost:3001)
pnpm db:indexes   # sync Mongo indexes; run against production after deploys that change models
pnpm bench:db     # performance: throwaway in-memory MongoDB on :27027 (never .env.local, which is Atlas)
pnpm bench seed && pnpm bench run   # 32k quotes; prints p50/p95 and each query's plan (index used, docs examined)
```

**Never run `pnpm e2e` without `E2E_BASE_URL`, and never run `pnpm seed` as-is:** both fall back to `.env.local`, whose `MONGODB_URI` is the Atlas database.
`pnpm test` spins up an in-memory MongoDB, using the cached binary pinned by `MONGOMS_VERSION=8.2.6`.

## Architecture (read docs/PLAN.md for the full map)

- `src/lib/money/`: integer money, the formula parser, and `computeTotals()`
- `src/lib/validators/`: Zod schemas shared by client forms and server actions
- `src/lib/constants.ts`: units, trades, roles and statuses. **Must never import mongoose.**
- `src/models/`: Mongoose schemas. `models/shared.ts` re-exports the constants.
- `src/server/tenant.ts`: `getTenant()` and `requireRole()`
- `src/server/repositories/`: all database access, scoped by org
- `src/server/services/`: business rules (quotes, onboarding, invoices, library, customers, reports, team, integrations, jobs, billing)
- `src/server/action.ts`: the `run()` wrapper, which returns `ActionResult` (`{ok, data}` or `{ok:false, error}`)
- `src/server/tradePacks.ts`: starter data for the 10 trades (the onboarding wizard only selects electrical)
- `src/app/api/health`: the container healthcheck (public; pings Mongo)
- `src/app/(app)/`: signed-in pages. `(auth)/`: login and signup. `onboarding/`. `q/[token]/`: the public quote page. `quotes/[id]/versions`: sent-version history and restore.

## Invariants (do not break)

1. **Money is integer minor units** (cents). Rates are basis points (825 = 8.25%). Never store or add floats. Parse input with `toMinor()` and display it with `formatMoney()`.
2. **One totals function.** `computeTotals()` in `src/lib/money/totals.ts` (server wrapper `totalsFor()`) is the only place totals are calculated. The builder, the server snapshot on save, the public page and the PDF all use it, and a test asserts they agree. Never re-implement the math.
3. **Tenancy.**
   - Org id always comes from `getTenant()` (session → membership). Never take it from the request.
   - Every query goes through a repository that wraps its filter in `scoped(ctx, …)`.
   - Public access is only by `publicToken` (nanoid 24) through `quotesRepo.byToken()`.
   - New tenant data needs an `organizationId: orgRef` field and an isolation test in `tests/tenant.test.ts`.
4. **Mutations are Server Actions** wrapped in `run()`. Call `requireRole()` before writing (viewer < estimator < admin < owner). Validate input with the shared Zod schema. Client-side reads go through Route Handlers plus TanStack Query.
5. **Plan limits** are enforced on the server only, through `can()` and `limits()` in `src/lib/limits.ts`. **There is a hard paywall:** `getTenant()` redirects accounts without an active paid plan to `/subscribe`; only `getTenantUnpaid()` skips that check (the pay page and checkout actions). The `free` plan limits only describe the locked state.
6. **Quote rules** (see `server/services/quotes.ts`):
   - Editing the scope, price or customer-facing text/settings of a signed quote clears the signature and sets the status back to `sent`. `contentKey()` covers customer, job site, lines, total, tax, discount, deposit, intro, terms, exclusions and warranty; notes and the title do not.
   - Every send pushes a version snapshot.
   - Contractor previews of `/q/[token]` don't count as views.
   - Drafts return 404 on the public link.
   - **Optimistic concurrency:** builder saves send `baseRev`, and `saveQuote` only writes when `editRev` still matches (then bumps it). A stale tab or device gets `ConflictError`, and the builder stops autosaving and offers a reload. Only builder saves and version restores bump `editRev`, so customer views and accepts never cause conflicts.
   - **Version history:** every send snapshots sections, options, totals, tax/discount/deposit and intro/terms/exclusions/warranty. `quotesRepo.get()` excludes `versions`; the history page uses `versionList`/`versionData`. Restoring an accepted quote clears the signature and returns it to `sent`; invoiced/paid quotes are locked.
   - **Libraries:** templates and assemblies are tenant-owned and available on every plan. Writes are estimator+, deletes admin+. Saving a quote as a template copies scope and text, not customer/status/version data. Deleting a library item never touches existing quotes.
7. All money-related logic needs a Vitest test. Keep business logic out of components.

## Gotchas found the hard way

- **Never match errors by `constructor.name`.** The production build minifies class names. Give every user-facing error class an explicit `name = "…"` and add it to `EXPECTED` in `server/action.ts`; `run()` returns it as `code`.
- **Mongoose drops `undefined` keys from `$set`**, so a cleared field would silently keep its old value. Build updates with `setUnset()` (repositories/base.ts), which turns undefined into `$unset`.
- Autosave retries only on network failures. Validation errors show once and wait for the next edit; conflicts stop autosave.
- Popups, `navigator.share` and the clipboard must run synchronously inside the tap (iOS Safari blocks them after an `await`). Save afterwards.
- PDF logos: `logoSrc()` only allows real `/uploads/<org>/logo/…` keys or URLs under `S3_PUBLIC_URL`. Never pass user URLs to react-pdf, which fetches them on the server.
- Google sign-in never auto-links to an existing password account (email sign-up isn't verified). Users see `/login?error=link`.
- **Mobile side sheets:** the base `SheetContent` applies `data-[side=right]:w-3/4`. A full-width editor must add `data-[side=right]:w-full` (templates and assemblies do); plain `w-full` loses to the variant class.
- **CSV import:** parse in the browser with PapaParse and validate every row on the server with the shared Zod schema. Customers and the price book both work this way; report row numbers instead of silently dropping rows.
- **Base UI `<Button>` renders `type="button"`.** Inside a `<form>` you must pass `type="submit"` or the form silently won't submit.
- Use `LinkButton` (`components/ui/link-button.tsx`) for links styled as buttons, not `<Button render={<Link/>}>`.
- **Importing mongoose into a client component** breaks the build with `Can't resolve 'tls'`. Client code may import from `@/lib/constants` but never from `@/models/*`.
- **Route files** (`route.ts`) may only export HTTP handlers and config. Put helpers in `src/lib/`.
- Uncontrolled money and percentage inputs: `MoneyInput` must not re-sync from props while focused, or it overwrites what the user is typing. Keep the `focused` ref.
- State that should not trigger autosave, such as `status` in `QuoteBuilder`, lives outside the `q` state object.
- `next.config.ts` sets `turbopack.root` to this folder (the repo root has another lockfile) and lists `@react-pdf/renderer` and `mongoose` under `serverExternalPackages`.
- react-pdf: built-in Helvetica only. Logos must be PNG or JPG; WebP and HEIC are skipped.
- Mongoose 9: use `returnDocument: "after"`, not `new: true`.
- **Performance rules (benchmarked 2026-12-11, `scripts/bench.mts`):** every list query needs an index whose fields match its filter then its sort exactly (ActivityLog sorts by `createdAt` _and_ `_id`, so both are in its indexes). Check new queries with `pnpm bench run`: the plan must show IXSCAN with no SORT stage, and documents examined close to documents returned. `quotesRepo.get/update` skip the `versions` snapshots; read them directly only when you need them. Aggregate per-period numbers in MongoDB rather than loading documents into JS. Load forms behind a tap (react-hook-form + zod) with `next/dynamic`.
- Zod 4: write optional text as `.transform(...).optional()`. The other order makes the key required in the inferred type.
- Vitest needs `oxc.jsx` automatic (already configured) and aliases `server-only` to `tests/empty.ts`.

## UI rules (flat design system)

- Tokens in `src/app/globals.css`:
  - brand palette shared with elstacks.com: primary cobalt `#2450f0`, accent / Send safety amber `#ffb224` (always ink text on amber, never white), ink `#0f1729`, paper `#f5f7fb` background
  - the desktop sidebar is ink (`--sidebar*` tokens); the active item gets an amber left marker
  - fonts: Instrument Sans (UI, weight 500 for headings), JetBrains Mono via `font-mono`
  - light theme by default; `ThemeToggle` in the top bar switches to dark and saves the choice in `localStorage.theme`
- Layout: `components/layout/TopBar.tsx` is the thin sticky header on every signed-in page except the builder: breadcrumbs (labels in its `LABEL` map, so add new route segments there), theme switch, notifications (customer activity from `/api/notifications`), profile menu with sign out. `PageHeader` and `PageBody` share one `CONTAINER` (max-w-6xl), and `PageBody` spaces blocks with `gap-4`: don't add per-page `space-y-*` or widths.
- 44px minimum tap targets, 8px radius (12px for cards), 1px borders, no gradients or shadows.
- Mobile-first: bottom tabs on phones, sidebar on desktop. The builder has its own bottom bar.
- Every page has a "?" help sheet (`components/layout/HelpButton.tsx`). Its text lives in `src/lib/help.ts`, one entry per route pattern. When you add a page or change what a page does, update its entry, and describe only features that exist.
- Interaction states (keep motion rare and useful):
  - Async buttons use `<Button pending={pending}>Label</Button>`: a spinner covers the label at the same width. Don't swap the label to "Saving…".
  - Card-like clickable things get the `pressable` utility (tiny scale on press); list rows get `transition-colors hover:bg-muted/50 active:bg-muted`.
  - Page content fades in once via the `enter` class on `PageBody`. No looping or decorative animation; `animate-spin` only on real loading.
  - One easing (`--ease-out`), 150ms for feedback. Name transition properties, never `transition-all`.
  - Each route segment shows a skeleton (`components/layout/PageSkeleton.tsx` via `loading.tsx`) shaped like the real page; `(app)/error.tsx` offers Try again.
  - Don't add a `loading.tsx` under `quotes/[id]`: it made every Base UI id in the builder mismatch on hydration. The builder uses the shared `(app)/loading.tsx`.
  - Icons: lucide only, stroke 1.75 set once by `LucideProvider` in `app/providers.tsx`; decorative icons are auto `aria-hidden`, icon-only buttons need an `aria-label`.
- Prefer native `<select>` on forms, for phone pickers.
- Money uses the `tabular` class. Status chips use `components/quote/StatusBadge`.
- Every list has an empty state with a call to action.
- No emoji in the UI.

## Environment

See `.env.example`. Locally, `.env.local` is enough with only `MONGODB_URI` and `AUTH_SECRET` set.

- No `RESEND_API_KEY`: emails are written to `.dev-mail/`.
- No `S3_*`: uploads go to local disk via HMAC-signed URLs (`signUpload` in `lib/storage.ts`). The folder is `UPLOAD_DIR` in production (`/var/www/quoteasily-uploads` on the VPS) or `public/uploads/` in dev.
- The dev email outbox is active only in dev or when `DEV_FALLBACKS=1` (needed for local `next start`). **Never set `DEV_FALLBACKS` in production.**
- Google login turns on automatically when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
- Rate limiting uses Upstash when `UPSTASH_*` is set, otherwise memory.

## Deployment (shared VPS with PM2 + nginx, no Docker; full runbook in docs/DEPLOY.md)

- Runs as PM2 process `quoteasily-app` (`<repo>/ecosystem.config.cjs`) on 127.0.0.1:3021 from `.next/standalone`, behind nginx, on a VPS shared with other sites. Never change anything that could affect them.
- Release: push to `main`. `.github/workflows/deploy.yml` runs this app's CI, then `scripts/deploy.sh` on the server (build, PM2 reload, `GET /api/health`, automatic rollback). Manual: `bash scripts/deploy.sh [ref]` as `deploy` in `~/apps/quoteasily`.
- **Build time vs runtime:** `NEXT_PUBLIC_APP_URL` is inlined at build, so the deploy script sources `.env.production` before `pnpm build`. Everything else is read at runtime from the same file through PM2. Never commit an `.env.production`.
- **Uploads:** `UPLOAD_DIR=/var/www/quoteasily-uploads`, written through `/api/upload/local` (HMAC-signed, 5-minute URLs) and served by nginx at `/uploads/*`. If `S3_*` is set, presigned bucket uploads are used instead. `lib/env.ts` decides which.
- **MongoDB:** Atlas (`MONGODB_URI`). The server IP must be on the Atlas network access list. Indexes are created automatically on start (`autoIndex`).
- One app process only: background jobs run in-process and rate limiting is in-memory. If you ever run more, set `UPSTASH_*` and `JOBS_DISABLED=1` on the extras.
- **Production environment** (`.env.production` on the server): `AUTH_SECRET`, `AUTH_URL`, `AUTH_COOKIE_DOMAIN=.elstacks.com`, `NEXT_PUBLIC_APP_URL`, `MONGODB_URI`, `RESEND_API_KEY`, `EMAIL_FROM`, `UPLOAD_DIR`, optional `GOOGLE_*` (redirect URI `https://app.elstacks.com/api/auth/callback/google`) and `S3_*`. `DEV_FALLBACKS` stays unset (the deploy script refuses it). Billing: the five `DODO_*` variables.
- A new runtime variable goes in `.env.production` on the server and in `.env.example` here.
- The whole subdomain stays noindex (header plus metadata, and nginx adds it to `/uploads`).
- CI: `.github/workflows/app-ci.yml` runs typecheck, lint, test and build; `deploy.yml` reuses it before deploying.

## Roadmap status

- **Phase 1 done:** auth, onboarding with trade packs, dashboard, customers, price book with CSV, quote builder, PDF in 3 layouts, send flows, public page with accept and decline.
- **Phase 2 done (2026-12-11):** good/better/best options, drawn signature with signed-PDF emails, automatic follow-ups and expiry (hourly in-process job, `server/services/jobs.ts`), invoices with hand-recorded payments, server-side notification read state.
- **Decided 2026-12-11: no payment collection for contractors.** Their customers pay them directly; payments are only recorded.
- **Paid plans (2026-12-11) through Dodo Payments** (`server/services/billing.ts`): Free 10 quotes/month and 1 person, Pro, Team. Limits live in `lib/limits.ts`; prices must match the Dodo products, `settings/billing/BillingPanel.tsx` and the marketing pricing page.
  - Only `POST /api/payments/webhook` (signature-verified, public in `authConfig`) writes `subscription`. Checkout sends `metadata.orgId`; events older than `subscription.eventAt` are ignored.
  - Gate a paid feature with `requireFeature()`/`can()` on the server; show `UpgradeState` in its place in the UI. Never break existing work on downgrade.
  - Env: `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY`, `DODO_PAYMENTS_ENVIRONMENT` (`live_mode` or test), `DODO_PRODUCT_PRO`, `DODO_PRODUCT_TEAM`.
- **Phase 3 done (2026-12-11):** team invites and roles with a business switcher (`server/services/team.ts`), Reports (`server/services/reports.ts`), integrations: QuickBooks CSV, calendar .ics feed, signed webhooks (`server/services/integrations.ts`).
- **Post-Phase 3 enhancement (2026-12-14):** competitor research (`docs/COMPETITORS.md`) and feature audit (`docs/FEATURE-AUDIT.md`), then:
  - editable Templates library (create/edit/duplicate/delete, save a quote as a template);
  - editable Assemblies library (variables, quantity formulas);
  - quote version history and restore (`quotes/[id]/versions`, `server/services/library.ts`);
  - exclusions and warranty on quotes, public page and PDF;
  - customer CSV import (`server/services/customers.ts`).
  - Next candidates, with rationale: quote attachments, payment schedule, manual acceptance, change orders, deposit/progress invoicing. See `docs/FEATURE-AUDIT.md`.
- Phase 3 rules to keep:
  - `getTenant()` honors the `qe_org` cookie only when the user has that membership. Never read an org id from anywhere else.
  - Webhooks go out from `activityRepo.log()` (fire and forget). New events: map the action in `EVENT_FOR` and add it to `WEBHOOK_EVENTS`. Never deliver to a URL that skipped `assertPublicUrl()`.
  - Reports, exports, integrations and team management are owner/admin only.
- Phase 2 rules to keep:
  - Options: `sections`/`totals` always hold the headline option (the accepted one, else the first). Never compute totals from `options` without the shared tax/discount/deposit.
  - An invoiced or paid quote's items and prices are locked (`saveQuote` throws); the invoice is a copy, not a live view.
  - Jobs must claim work with a conditional update before side effects (emails), so overlapping runs are safe.
- Deferred items and every assumption: `docs/ASSUMPTIONS.md`. Update it when you make a new product decision.
- Feature spec: `docs/FEATURES.md`. APIs/actions: `docs/API.md`. Workflows and QA: `docs/WORKFLOWS.md`. Setup: `docs/SETUP.md`.
- Add a `CHANGELOG.md` entry and a "what to test manually" list per phase.
