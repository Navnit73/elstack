# Workflows

End-to-end flows as the app implements them. The file references are the places to change when a
flow changes.

## 1. First run (sign up → first quote)

1. `/signup` → `signupAction` creates the user and signs in.
2. `/onboarding` → business name, trade(s), logo, currency, tax, terms.
3. `completeOnboarding` → `createOrganization()` creates the org and membership, then
   `loadTradePacks()` seeds:
   - price book items for each chosen trade,
   - assemblies,
   - one quote template per trade.
4. The user lands on `/quotes/new?tutorial=1`; the builder explains the flow.
5. The dashboard's Getting Started checklist ticks logo, prices, customer, quote, sent, invoice as
   each is done.

Code: `src/app/onboarding/`, `src/server/services/onboarding.ts`, `src/server/tradePacks.ts`.

## 2. Build → send → accept → invoice

```text
New quote (blank/template)
  → builder autosave (draft)
  → Send email/SMS/WhatsApp/link (marks sent, snapshot v1)
  → customer opens /q/[token] (viewed, activity log)
  → accept with name + signature (accepted)  ── or decline with reason
  → Create invoice (invoiced; quote locked)
  → record payments (partially_paid → paid; quote paid)
```

### Build

- `newQuoteAction` numbers the quote `Q-{YYYY}-{0001}` (per-org counter, resets yearly), applies the
  template/default tax/deposit/validity/terms, and redirects to `/quotes/[id]`.
- The builder sends the whole `QuoteSaveInput` on autosave with `baseRev`. The server:
  1. validates with `quoteSaveSchema`,
  2. resolves options (headline = selected or first),
  3. computes totals with `totalsFor()`,
  4. refuses changes on invoiced/paid quotes,
  5. clears the signature if the agreed content changed,
  6. writes only if `editRev` still matches, then bumps it.

### Send

- `sendQuoteAction` requires at least one line and a future valid-until date.
- It renders the email, sends via Resend (or writes `.dev-mail/`), then `markSent()`:
  - status becomes `sent` (or stays `viewed`/`accepted`),
  - `sentAt`, `version`, `followUpsSent = 0`,
  - pushes a version snapshot with sections, options, totals, tax/discount/deposit and the text
    blocks.
- SMS/WhatsApp/link sharing calls `markSharedAction`, which marks a draft/expired quote sent but
  does not push another snapshot if it was already sent.

### Accept/decline

- `decideAction` validates with `publicDecisionSchema` (accept requires a PNG signature).
- `decide()`:
  - rejects unless status is `sent`/`viewed` and not expired,
  - for options, requires a selected option and copies its sections into the headline,
  - applies ticked optional add-ons,
  - recomputes totals,
  - records `{ name, imageUrl, ip, ua, at }`,
  - logs the event.
- Both sides get the signed PDF by email.

### Invoice

- `createInvoiceAction` → `createInvoiceFromQuote()`:
  - only an accepted/invoiced/paid quote,
  - copies ticked optional lines as ordinary lines, drops unticked add-ons,
  - computes totals without the deposit,
  - numbers `INV-{YYYY}-{0001}`, due in 14 days, sets quote `invoiced`.
- `recordPayment()` prevents overpayment, updates invoice status and quote `paid`, and writes a
  `Payment` row.
- `voidInvoice()` refuses if payments exist; otherwise marks the invoice void and returns the quote
  to `accepted`.

## 3. Template workflow

### Create from scratch

1. **Templates → New template**.
2. Name, trade, PDF layout.
3. Add sections and lines (description, quantity, unit, cost, price, taxable, optional).
4. Optionally fill intro, terms, exclusions, warranty.
5. **Save template** → `saveTemplateAction` validates, normalizes markup, clears photo URLs and
   assigns a fresh subdocument id.

### Save from a quote

1. Open a quote in the builder.
2. Three-dot menu → **Save as template**.
3. `saveQuoteAsTemplateAction` copies the current scope and text blocks, using the quote title as the
   default name.

### Use

- **Templates → the file-plus button on a row**, or **New quote → From a template**.
- `createQuote()` copies the template sections into the new quote, including optional flags, and
  copies intro, terms, exclusions and warranty. It uses the template layout for the PDF.

### Edit/delete/duplicate

- Click a row to open the editor. Save, duplicate, delete.
- Deleting never touches existing quotes. Duplicate appends " (copy)".

Roles: estimator+ writes, admin+ deletes, viewer reads.

## 4. Assembly workflow

1. **Assemblies → New assembly**.
2. Name and trade.
3. Add variables (label, key used in formulas, default). Example: `length`, `width`.
4. Add lines. A quantity may be a number or a formula such as `length*width/32`.
5. Save → `saveAssemblyAction` validates the formula with the defaults and stores the computed
   `qty`.
6. In a quote, **Add item → Assemblies → pick one**. If it has variables, the sheet asks for them
   and evaluates each line's formula. All lines are inserted at once.
7. Edit/duplicate/delete from the list.

## 5. Version history and restore

1. Open a quote → three-dot menu → **Version history**.
2. Versions are newest first; the latest sent version is marked.
3. Expand a version to see its lines, options, totals, terms, exclusions and warranty.
4. **Restore**:
   - Loads the snapshot, recomputes totals with the snapshot's tax/discount/deposit.
   - Replaces sections/options/text.
   - Clears `selectedOptionId`.
   - If the quote was accepted: clears signature and `acceptedAt`, sets status `sent`.
   - If invoiced/paid: refuses.
   - If declined: restore replaces the scope; it stays declined until the next send, which reopens it.
   - Bumps `editRev` (a stale builder tab cannot overwrite the restore).
   - Logs `version_restored` (and `signature_cleared` when applicable).
5. Restoring never removes history. The next send adds a version.

## 6. Customer import

1. **Customers → Import CSV**.
2. The browser parses the file with PapaParse and posts the rows to `importCustomersAction`.
3. The server validates each row with `customerSchema`, maps address columns, lowercases the email,
   inserts the good rows, and returns `{ imported, skipped, errors }`.
4. The UI toasts the counts and up to three row errors; refresh shows the imported customers.

Expected header names are case-insensitive:

```csv
name,email,phone,company,address,city,state,zip,notes
Pat Lee,pat@example.com,555-0101,Lee Homes,12 Oak St,Austin,TX,78701,VIP
```

Up to 2,000 rows per import. Duplicates are allowed (no merge yet).

## 7. Follow-ups and expiry

Hourly, `runJobs()`:

1. Finds `sent`/`viewed` quotes with `validUntil < now`, atomically marks them `expired`, logs it.
2. Finds unanswered quotes at least 3 days after the last send, with a customer email, not expired,
   and the org's follow-ups on and on a plan that includes them. It claims each reminder
   (`followUpsSent` conditional update), sends the email, logs `follow_up_sent`, and restores the
   counter if sending fails.

The job runs in-process (`instrumentation.ts`). With one process there is no lock contention; the
conditional updates still make extra runs safe.

## 8. Team, reports, integrations, billing

- **Invite:** admin/owner enters email + role → SHA-256 token stored, 7-day expiry, bound to email.
  The invitee opens `/invite/[token]`, creates an account (or signs in) and joins.
- **Business switch:** the profile menu sets `qe_org`; `getTenant()` honors it only for a real
  membership.
- **Reports:** owner/admin, Team plan. `buildReport()` computes the period in MongoDB timezone
  buckets.
- **Integrations:** owner/admin, Team plan. CSV downloads, private `.ics` token, signed webhooks.
  Webhooks fire from `activityRepo.log()` and never block the request.
- **Billing:** settings only. Dodo checkout/customer portal. The webhook is the only subscription
  writer; out-of-order events are ignored.

## Status reference

```text
draft ──send──▶ sent ──view──▶ viewed ──accept──▶ accepted ──invoice──▶ invoiced ──pay──▶ paid
  │               │                  │
  │               ├──decline──▶ declined ──re-send (or restore then send)──▶ sent
  │               └──validUntil passes──▶ expired ──re-send with a new date──▶ sent
  └──share──▶ sent

accepted ──edit customer, site, scope, price or legal text──▶ sent  (signature cleared; customer re-approves)
invoiced/paid ──edit items or prices──▶ refused until the invoice is voided
```

An invoiced/paid quote is locked for item and price changes until its invoice is voided.

## Manual QA checklist for the 2026-12-14 pass

Run with `pnpm dev` against a local DB. Use a fresh sign-up so the trade pack is seeded.

1. **Templates**
   - Templates → New template → name it, add a line with a price, save; it appears in the list.
   - Open it again; change the name and price; save; reload — changes persist.
   - Start a quote from it; line and price are in the builder.
   - Builder three-dot menu → Save as template; a new template appears.
   - Duplicate and delete a template; existing quotes are unchanged.
   - As a viewer, the editor is read-only; as an estimator, delete is hidden.
2. **Assemblies**
   - New assembly → add a variable `length` (default 12) → line quantity `length*2` → save.
   - Insert it in a quote's Add item → Assemblies → enter length 10; quantity is 20.
   - Enter a bad formula (`width*2` with no `width`); save shows the formula error.
   - Duplicate and delete.
3. **Version history**
   - Send a quote; open Version history; version 1 shows lines and total.
   - Change a price, send again; version 2 appears.
   - Restore version 1; builder shows the old price and "Version 1 restored".
   - Accept the quote; restore again; signature is cleared and status returns to Sent.
   - Create an invoice; restore is disabled and the locked note shows.
   - Decline another quote; restore a version and send again; it reopens as Sent and the decline is cleared.
   - Change terms or exclusions on an accepted quote; the signature is cleared and it returns to Sent.
4. **Exclusions and warranty**
   - Add both in the builder details; save.
   - Open the public page and the PDF; both sections appear.
   - Save the quote as a template; the new quote from it carries the same text.
5. **Customer import**
   - Import the sample CSV above; the row appears with the phone/address.
   - Import a row with no name and a bad email; the toast reports skipped rows.
   - As a viewer, the Import button is hidden.
6. **Regression**
   - `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
   - `E2E_BASE_URL=http://localhost:3001 pnpm e2e` (local DB + dev email fallback).
