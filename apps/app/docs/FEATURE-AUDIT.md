# Feature audit and gap analysis

Date: **2026-12-14**. This audit compares the shipped app in `apps/app/` with the contractor
quoting standards in [COMPETITORS.md](COMPETITORS.md). It records what exists, what is missing, and
what this pass changes. It is deliberately blunt: a field in a Mongoose schema is not a feature
until a user can reach it.

## How the audit was done

1. Read every page, server action, route handler, model and service under `src/`.
2. Walked the main workflows in code: onboarding → library → quote builder → send → public page →
   accept → invoice → reports.
3. Checked the schema for fields with no UI or no rendering path (`attachments`, `paymentSchedule`,
   `exclusions`, `warranty`, `tags`) with a repository-wide search.
4. Compared the result with the competitor matrix and the 14 market standards.

## Feature inventory (as shipped)

| Area | What exists | Evidence |
|---|---|---|
| Auth | Email/password, Google (when configured), JWT sessions, rate-limited, invites | `src/auth.ts`, `src/lib/auth/config.ts`, `(auth)/*` |
| Onboarding | 3-step wizard, 10 trade packs (price book, assemblies, template per trade) | `src/app/onboarding/*`, `src/server/services/onboarding.ts`, `src/server/tradePacks.ts` |
| Dashboard | Pipeline, won, win rate, viewed, drafts, status breakdown, recent activity, getting-started checklist | `src/app/(app)/dashboard/page.tsx` |
| Customers | List/search, create/edit/delete, per-customer quote history, notes | `customers/*` |
| Price book | Search, create/edit/deactivate, cost↔markup↔price sync, CSV import/export | `price-book/*`, `api/price-book/*` |
| Assemblies | Insert from the builder, prompt for variables, list/preview | `assemblies/page.tsx`, `api/price-book/route.ts`, `AddItemSheet.tsx` |
| Templates | List/preview, start a quote from one | `templates/page.tsx`, `quotes/new/*` |
| Quote builder | Customer picker + inline create, sections, drag reorder, price-book/assembly/custom lines, quantity formulas and steppers, per-line cost/markup/tax/optional, line notes, up to 10 photos, internal/customer notes, terms, job address, validity, 3 PDF layouts, autosave with retry and optimistic concurrency | `QuoteBuilder.tsx`, `LineItemRow.tsx`, `actions.ts`, `services/quotes.ts` |
| Good/better/best | 2–4 options, per-option sections, shared tax/discount/deposit, customer picks one on accept | `OptionTabs.tsx`, `services/quotes.ts`, `options.test.ts` |
| Money | Integer minor units, basis-point rates, one `computeTotals()`, margin and deposit | `lib/money/*`, `money.test.ts` |
| PDF | Branded classic/modern/compact, logo, signature, options, invoice variant | `lib/pdf/*`, `api/pdf/[id]` |
| Send | Email (Resend or dev outbox), SMS, WhatsApp, share/copy link, mark sent, snapshot version | `SendSheet.tsx`, `quotes/actions.ts` |
| Public quote | No-login page, brand bar, sections, optional add-ons, totals, comments, accept with typed name + drawn signature, decline with reason, PDF download, view tracking | `q/[token]/*` |
| Follow-ups | 3/7-day automatic reminders, hourly expiry job, claim-before-send | `services/jobs.ts`, `instrumentation.ts`, `jobs.test.ts` |
| Invoices | One per accepted quote, items/prices locked, due date, email PDF, record/remove payments, void, quote paid state | `services/invoices.ts`, `invoices/*` |
| Reports | Sent, win rate, won, collected, 12-month revenue, outstanding/overdue, by person (Team plan) | `services/reports.ts`, `reports/*` |
| Team | Invites (hashed, 7-day, email-bound), roles, business switcher (Team plan for >1 user) | `services/team.ts`, `settings/team/*` |
| Integrations | QuickBooks CSV, .ics calendar feed, signed webhooks (Team plan) | `services/integrations.ts`, `settings/integrations/*` |
| Billing | Dodo checkout/portal, webhook-only subscription writes, plan limits | `services/billing.ts`, `settings/billing/*`, `api/payments/webhook` |
| Notifications | Customer views/accepts/declines/comments + automatic events, server-side seen state | `api/notifications`, `services/notifications.ts` |
| Ops | Health check, rate limiting, uploads (S3/R2 or local HMAC), indexes, benchmark script, CI | `api/health`, `lib/storage.ts`, `scripts/*`, `.github/workflows` |

## What is missing or incomplete

Severity is from the point of view of a contractor evaluating a quoting tool. Effort is a rough
engineering estimate, not a promise.

| # | Gap | Severity | Effort | Evidence / why it matters |
|---|---|---|---|---|
| 1 | **Templates cannot be created, edited, duplicated or deleted.** They only come from the trade pack. | High | M | `templates/page.tsx` is a read-only list; the README and `help.ts` say "Templates come with your trade pack." Every competitor treats templates as a user library. |
| 2 | **Assemblies cannot be created, edited or deleted.** The help text says "Building your own is coming in a later update." | High | M | `assemblies/page.tsx` is read-only; `library.ts` has only `list/get/remove`. Assemblies are the main repeat-quoting accelerator. |
| 3 | **Sent-version history is stored but invisible.** | High | S | `Quote.versions` is pushed on every send; `markSent()` writes it; `quotesRepo.get()` deliberately excludes it; no page reads it. Competitors sell revision history as trust/audit. |
| 4 | **Exclusions and warranty never reach a quote.** | High | S | `QuoteTemplate` has `exclusions` and `warranty`; `Quote` does not. Terms are shown, but "not included" and warranty are the two sections homeowners are told to check. |
| 5 | **Customers cannot be imported**, while the price book can. | Medium | S | `price-book/actions.ts` has CSV import; `customers/actions.ts` has no import. Jobber, Housecall Pro, ServiceM8 and Contractor Foreman all import clients. |
| 6 | Quote-level attachments are a schema field only. | Medium | M | `Quote.attachments` exists; no upload, validator, page or PDF path. Only line photos are reachable. |
| 7 | Payment schedule is a schema field only. | Medium | M | `Quote.paymentSchedule` exists; no UI, rendering or validation. Deposit is shown as one amount. |
| 8 | No manual/offline acceptance path. | Medium | M | `decide()` is the only way to accepted, and it requires the customer's drawn signature on the public page. A verbal yes or a paper signature cannot be recorded. |
| 9 | No change orders. | Medium | L | Accepted scope can only be edited (which clears the signature) or duplicated. Joist gates change orders to Elite; Contractor Foreman includes them. |
| 10 | No deposit invoice / progress invoicing. | Medium | L | One invoice per quote; the deposit is display-only. ServiceM8 and Jobber support progress invoicing. |
| 11 | No scheduling, jobs, dispatch or checklists. | Out of quoting scope | XL | Adjacent field-service category. Deliberately out of scope; the product is a quoting tool. |
| 12 | No AI drafting despite an `ai` plan flag. | Low | M | `lib/limits.ts` declares `ai` and `aiDraftsPerDay`; no code reads them. Avoid shipping a paid claim without a provider and tests. |
| 13 | No tax-inclusive pricing or multiple tax rates. | Low | M | One `taxRateBps` per quote. Common in UK/EU/AU; the current app is US-default. |
| 14 | No per-line discounts. | Low | M | Quote-level percent/fixed discount only. |
| 15 | Customer tags are a model field with no UI. | Low | S | `Customer.tags` exists; no filter or editor. |
| 16 | No customer merge or archive. | Low | M | Delete is blocked when quotes exist, so duplicates accumulate. |
| 17 | No quote import. | Low | L | Jobber imports quotes; not essential for a new product. |
| 18 | No PWA/offline drafting. | Low | L | Deferred in `ASSUMPTIONS.md`; autosave retries on network failure. |
| 19 | No audit certificate PDF for acceptance. | Low | S | Activity page shows name/time/IP/device and the signature image; the signed PDF shows the signature. A separate certificate is nice-to-have. |
| 20 | No custom fields. | Low | L | Not necessary for the current segment. |

## Standards scorecard

| Standard | Status | Notes |
|---|---|---|
| 1. Quote in minutes on a phone | **Strong** | One-screen builder, sticky totals, search-first add item, autosave. |
| 2. Reusable library | **Weak → fixed** | Price book is good; templates/assemblies were read-only. |
| 3. Clear scope | **Strong** | Sections, units, quantities, per-line notes/photos, optional lines. |
| 4. Options and add-ons | **Strong** | Good/better/best + optional lines. |
| 5. Deposits and expiry | **Partial** | Deposit and expiry shown; no payment schedule, no deposit invoice. |
| 6. Approval audit trail | **Strong** | Typed name + drawn PNG, IP/UA/time, signed PDF emails. |
| 7. Branded output | **Partial → fixed** | Logo, color, layouts, terms, license; exclusions/warranty missing. |
| 8. Follow-up automation | **Strong** | 3/7-day reminders, view notifications, expiry job. |
| 9. Quote → invoice | **Strong** | Copy of accepted scope, locked after invoicing, partial payments, void. |
| 10. Revision history / change control | **Partial → fixed** | Snapshots stored; no UI; change orders still absent. |
| 11. Customer record / import | **Partial → fixed** | Record + history; import missing. |
| 12. Legal protection | **Partial → fixed** | Terms + signature; exclusions/warranty missing. |
| 13. Team and reporting | **Strong** | Roles, invites, per-person reports. |
| 14. Integrations | **Strong for the tier** | CSV, .ics, webhooks. |

## Scope of this pass

Implemented now, because they are quoting-core and four of the five already have data-model or
service scaffolding:

1. **Template library (CRUD + save quote as template).** New `templateSchema`, repository writes,
   server actions, editor UI, delete/duplicate, "Use template", "Save as template" from a quote.
2. **Assembly library (CRUD).** New `assemblySchema`, repository writes, server actions, editor UI
   with variables, delete/duplicate.
3. **Version history and restore.** Read the stored snapshots, show what was sent and when, restore
   one with the same signature/lock rules as an edit.
4. **Exclusions and warranty on quotes.** Model + validator + builder + public page + PDF, copied
   from templates and duplicated with quotes.
5. **Customer CSV import.** Mirrors the price-book importer; validated per row, reports bad rows,
   tenant-scoped.

Not in this pass, kept in the roadmap with reasons:

- Attachments, payment schedule, manual acceptance, change orders, deposit/progress invoicing
  (medium complexity, and each needs a product decision about billing semantics).
- AI drafting (needs a provider, spend cap and a way to keep the plan claim honest).
- Scheduling/jobs/dispatch (out of the quoting category).
- Tax-inclusive pricing, per-line discounts, customer merge/archive, PWA (later).

## Outcome (2026-12-14)

| Gap | Status | Where |
|---|---|---|
| 1. Templates CRUD / save as template | **Shipped** | `templates/`, `server/services/library.ts`, `quotes/actions.ts`, `quotes/new` |
| 2. Assemblies CRUD / variables / formulas | **Shipped** | `assemblies/`, `server/services/library.ts`, `api/price-book`, `AddItemSheet` |
| 3. Version history and restore | **Shipped** | `quotes/[id]/versions/`, `server/services/library.ts`, `models/Quote.ts` |
| 4. Exclusions and warranty on quotes | **Shipped** | `models/Quote.ts`, `QuoteBuilder`, public page, PDF, templates |
| 5. Customer CSV import | **Shipped** | `customers/CustomerImportButton.tsx`, `server/services/customers.ts` |
| 6–10. Attachments, payment schedule, manual acceptance, change orders, deposit/progress invoicing | Deferred | Recorded in `ASSUMPTIONS.md` and below |
| 11–20. Scheduling, AI, tax-inclusive, per-line discounts, tags UI, merge, quote import, PWA, certificate, custom fields | Deferred / out of scope | Recorded in `ASSUMPTIONS.md` |

Verification: `pnpm typecheck`, `pnpm lint`, `pnpm test` (86 tests, including the new library and
version suites), `pnpm build`, the Playwright smoke flow, and a manual pass over templates,
assemblies, version restore, customer import, and the public/PDF exclusions and warranty.

## Invariants this pass must not break

- Money remains integer minor units; all totals still go through `computeTotals()`.
- Every new query is tenant-scoped through `scoped()` and has an isolation test.
- Template/assembly writes require `estimator`; deletes require `admin` (same as price book).
- A restored or edited accepted quote clears its signature and returns to `sent`.
- Invoiced/paid quotes stay locked; restore refuses them.
- Version snapshots are never loaded by the normal quote read path.
- No marketing pages are touched (this repo's root app is separate).
- The existing UI language, spacing, controls and help-sheet pattern are reused; no redesign.

## Verification for this pass

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- New tests: template/assembly CRUD + tenant isolation, version restore (content, signature
  clearing, invoice lock), exclusions/warranty round-trip, customer import validation.
- Manual smoke: create/edit/delete a template and an assembly, apply a template, restore a version,
  import customers, view a quote with exclusions/warranty on the public page and PDF.
