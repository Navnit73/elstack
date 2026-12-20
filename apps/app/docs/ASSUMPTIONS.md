# Assumptions

Decisions made instead of asking questions. Change any of them freely.

## Product
- A user can belong to several businesses. The active one comes from the `qe_org` cookie set by the switcher, honored only if the user has a membership there; otherwise the oldest membership.
- **Team roles:** owner (one per business, can't be removed or changed), admin (everything except changing admins/owner), estimator (build, send, invoice), viewer (read-only). Invites are single-use, 7 days, bound to the invited email, stored as a SHA-256 hash. Re-inviting the same email cancels the older link. No ownership transfer yet.
- **Reports** are for owners and admins (they show revenue and money owed). Months follow the org's timezone; "won" means accepted, invoiced or paid quotes accepted in the period.
- **Integrations need no outside accounts:** QuickBooks is a CSV import (not the QuickBooks API), the calendar is a subscribed .ics feed (not Google sign-in), Zapier uses a webhook. Webhooks are https-only, refused for private/internal addresses, signed `t=<unix>,v1=<HMAC-SHA256 of "t.body">`, sent once per event with a 5 s timeout and no retries (last status shown in settings).
- Quote numbers default to `Q-{YYYY}-{0001}` and reset each year; the counter is per org.
- Default quote validity is 30 days; expired quotes can't be accepted until re-sent.
- Deposit defaults come from the first trade picked in onboarding (service trades 0%, remodel/GC 25%, HVAC/landscaping 30%, roofing/concrete/flooring 40%). The deposit is only *shown* on the quote; the app never collects it (decision 2026-12-11: no payment collection, no Stripe Connect). Customers pay the contractor directly.
- Acceptance needs a typed name **and a drawn signature**, recorded with IP, user agent and time. The signature is kept inline on the quote as a PNG data URL (a few KB), so it needs no file storage and the PDF renderer never fetches a URL for it. Both sides get the signed PDF by email.
- **Paid plans via Dodo Payments (2026-12-11, replaces "no paid plans").** Free 10 quotes/month and 1 person; Pro adds unlimited quotes, follow-ups, options and invoices; Team adds 5 people, Reports and Integrations (`lib/limits.ts`). Dodo `past_due` keeps access (its grace period); `on_hold`, `paused`, `cancelled`, `expired` drop to Free limits. Existing businesses got no grace period. Downgrades never break existing work: quotes with options keep them, existing invoices open, over-limit teams keep their members but can't invite.
- **Options (good/better/best):** 2 to 4 per quote, each a full set of sections; tax, discount and deposit are shared. Until the customer accepts, lists, the dashboard and follow-up emails use the first option's price (emails show the range). Accepting copies the chosen option into the quote's sections.
- **Follow-ups:** 3 and 7 days after the last send, only to customers with an email, only while the quote is sent/viewed and not expired. Re-sending starts the count over. One org-wide switch, no per-quote setting yet.
- **Invoices:** one per quote, numbered `INV-{YYYY}-{0001}`, due 14 days after creation, no deposit line (deposits received are recorded as payments). An invoiced or paid quote's items and prices are locked; voiding the (unpaid) invoice unlocks it. Only owners and admins can remove payments or void.
- **Notifications** are the activity log filtered to customer and automatic events; read state is one "seen at" time per user per org (on the membership), not per item.
- Editing items, prices or the customer-facing text/money settings on an accepted quote clears the signature and returns it to "sent", so the customer must re-approve (from research: contractors and customers expect this). The fingerprint covers the customer, job site, lines, total, tax, discount, deposit, intro, terms, exclusions and warranty; customer/internal notes and the title do not invalidate a signature and stay editable after invoicing.
- A version snapshot is stored every time a quote is sent (revision history).
- Optional lines are excluded from totals until the customer ticks them on the public page.
- Tax is one rate per quote applied to lines marked taxable; the discount is pre-tax and prorated between taxable and non-taxable lines.
- Quantities keep up to 4 decimals; money is rounded half away from zero to the cent.
- Contractor previews of the public page (signed in as a member of the org) are not counted as customer views.
- Drafts are not visible on the public link until sent at least once.
- Starter price-book prices are illustrative US averages, not regional pricing.
- **Templates and assemblies are org libraries, on every plan (2026-12-14).** Estimators create/edit, admins delete, viewers read. Templates can be created blank, edited, duplicated, deleted, saved from a quote, and used to start a quote. Assemblies support up to 6 variables and quantity formulas evaluated against them. Deleting either never changes quotes already created from it.
- **Version history is a customer-facing audit trail (2026-12-14).** Every send snapshots sections, options, totals, tax/discount/deposit, intro, terms, exclusions and warranty. Restoring an accepted quote clears the signature and returns it to Sent; invoiced/paid quotes are locked. Restoring never deletes history.
- **Exclusions and warranty are first-class quote text (2026-12-14).** Plain text, copied from templates and duplicated with quotes, shown on the public page and PDF. They are not rich text and not a separate legal document.
- **Customer CSV import validates, it does not merge (2026-12-14).** Up to 2,000 rows, case-insensitive headers, bad rows skipped and reported. Duplicates are allowed; no merge/archive yet.
- **Marker of a long-lived quote:** `editRev` is only about editing, not customer actions. Version restore bumps it, so a stale builder tab is rejected.
- **Re-sending a declined quote reopens it (fixed 2026-12-14).** `markSent()` treats `declined` like `draft`/`expired`: status becomes `sent` and `declinedAt`/`declineReason` are cleared (the decline stays in the activity log). A version restore on a declined quote leaves it declined until that send, so the customer sees the revised quote only after it is shared again.

## Technical
- Next.js 15.5 (as specified), Mongoose 9, Auth.js v5 beta, Zod 4, Tailwind v4.
- shadcn/ui's current CLI installs the **Base UI** variant; components are restyled to the flat design system (44px controls, 8/12px radius, no shadows or gradients). Native `<select>` is used for pickers because it gives the best phone UX.
- Emails are plain HTML templates (inline styles, table layout) rather than React Email, to avoid `react-dom/server` inside the App Router server bundle. Same output for customers.
- PDFs use Helvetica (built into react-pdf) instead of Inter, which would need font files at render time. Logos must be PNG or JPG (react-pdf doesn't support WebP/HEIC).
- Without `RESEND_API_KEY`, emails are written to `.dev-mail/` (only in development or with `DEV_FALLBACKS=1`).
- **Hosting is a shared VPS with PM2 and nginx** (no Docker), not Vercel, decided 2026-12-11. The marketing site and the app run as two PM2 processes next to the owner's other sites; MongoDB is Atlas. Uploads are stored on disk (`UPLOAD_DIR`) and served by nginx; R2/S3 is optional. Rate limiting stays in-memory because there's one app instance.
- Rate limiting uses Upstash Redis when configured, otherwise an in-memory window (per instance).
- Light theme by default; the header switch saves dark mode per browser (`localStorage`).
- Background jobs (expiry, follow-ups) run hourly inside the app process (`src/instrumentation.ts`), which fits the single app container. Set `JOBS_DISABLED=1` on extra replicas if the app is ever scaled out; jobs claim work atomically either way.
- The whole `app.` subdomain sends `X-Robots-Tag: noindex, nofollow` and `robots` metadata noindex.
- A local MongoDB 8.2 binary (via mongodb-memory-server) is used for development and tests, so Atlas and Docker aren't needed locally.

## Deferred after the 2026-12-14 enhancement pass
- Quote-level file attachments (the `attachments` field and line photos exist; the upload flow only allows images).
- Payment schedule/milestones (`paymentSchedule` exists; deposit is the only displayed amount).
- Manual/offline acceptance recorded by the contractor.
- Change orders.
- Deposit invoices and progress invoicing (one invoice per quote today).
- AI drafting: `limits.ts` reserves an `ai` flag and `.env.example` has `DEEPSEEK_API_KEY`/`FEATURE_AI_DRAFT`, but there is no implementation or spend cap.
- Tax-inclusive pricing, multiple tax rates, per-line discounts.
- Customer merge/archive and tags UI.
- Quote import.
- PWA install and offline drafting (service worker + IndexedDB): autosave retries on flaky connections today.
- Husky pre-commit: needs a git repository (this project isn't one yet). CI runs the same checks.
- Sentry: errors go through one place (`server/action.ts`) where a Sentry call can be added once a DSN exists.

## Technical notes from 2026-12-14
- `quotesRepo.get()` still excludes `versions`; only the version page and restore path load them (`versionList`/`versionData`).
- Version restore must use `setUnset()` for `signature`/`acceptedAt`/`selectedOptionId`; Mongoose drops `undefined` keys from `$set`, which would silently keep the old signature.
- The base `SheetContent` uses `data-[side=right]:w-3/4`; full-width mobile editors add `data-[side=right]:w-full`.
- Customer import parses with PapaParse in the browser and validates with the shared `customerSchema` on the server; the price book uses the same pattern.
- No new environment variables, indexes or deployment steps were required.
