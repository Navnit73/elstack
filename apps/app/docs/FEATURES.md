# Feature specification

The product as it exists today. This document is the reference for what a user can do, what the
server enforces, and what is deliberately not included. Pricing and plan limits are in the
[README](../README.md).

## Product in one sentence

Quoteasily is a phone-first electrical quoting and estimating tool: an electrician builds a takeoff
and quote on site, sends it, the customer accepts it online with a signature, and the accepted scope
becomes an invoice. The onboarding flow and starter libraries are electrical only.

## Plans

| | Free | Pro | Team |
|---|---|---|---|
| Quotes per month | 10 | Unlimited | Unlimited |
| People | 1 | 1 | Up to 5 |
| E-signature, branded PDF | Yes | Yes | Yes |
| Electrical takeoff, bid summary, estimate documents | Yes | Yes | Yes |
| Good/better/best options | — | Yes | Yes |
| Automatic follow-ups | — | Yes | Yes |
| Invoices | — | Yes | Yes |
| Reports | — | — | Yes |
| Integrations (CSV, calendar, webhooks) | — | — | Yes |
| Price book, templates, assemblies, customers, version history | Yes | Yes | Yes |

Limits are enforced on the server through `src/lib/limits.ts`. A downgrade never deletes or locks
work a business already created; it only removes access to new use of the gated feature.

## Quote builder

A quote is one screen with autosave. There is no multi-step wizard.

- **Customer:** pick an existing customer or create one inline (name, email, phone, company).
- **Title and job address:** free text and a US-style address block (street, city, state, ZIP).
- **Sections:** named groups of lines (for example Demo, Install, Cleanup). Sections reorder; lines
  drag to reorder within a section.
- **Line items:** description, quantity, unit, unit cost, unit price, markup, taxable, optional,
  customer-facing note, and up to 10 photos.
- **Units:** `ea`, `hr`, `sqft`, `lf`, `sqyd`, `day`, `lump`.
- **Quantity math:** quantities accept arithmetic and variables-free formulas such as `12*10`,
  `(14+2)*8.5`. The parser never uses `eval`.
- **Markup:** the business default is applied to new lines; each line can override it. Changing cost
  updates price by markup; changing price updates markup from cost. Cost and margin are never shown
  to the customer.
- **Optional add-ons:** an optional line is excluded from totals until the customer ticks it on the
  public page. Optional lines show separately as "optional items not included".
- **Good/better/best options:** "Offer options" turns the quote into 2–4 alternatives, each with its
  own sections. Tax, discount and deposit are shared. The customer picks one and accepts it; only
  that option is copied into the quote's headline sections.
- **Tax:** one rate per quote, applied to taxable lines. The discount is pre-tax and prorated
  between taxable and non-taxable lines.
- **Discount:** percent or fixed amount.
- **Deposit:** percent or fixed amount, shown on the public page and PDF as due on acceptance. The
  app never collects it.
- **Validity:** a date. Past that date the quote opens as expired and cannot be accepted.
- **Text blocks:** intro / scope summary, notes for the customer, internal notes (never shown), terms
  and conditions, **not included (exclusions)**, and **warranty**.
- **PDF layout:** classic, modern or compact. Per quote, defaulting from the business setting.
- **Autosave:** changes save after a short idle period. Network failures retry; validation errors
  stop and show once; a stale tab gets a conflict and is told to reload instead of overwriting a
  newer edit.
- **Signature safety:** changing the customer, job site, lines, prices, tax, discount, deposit, intro, terms, exclusions or warranty on an accepted quote clears the signature and returns it to `sent`. The quote title and customer/internal notes do not.
- **Save as template:** copies the current scope and text blocks into the Templates library.
- **Version history:** every send stores a snapshot; see below.

### Amount math

All money is integer minor units (cents). Rates are basis points (`825` = 8.25%). One function,
`computeTotals()` in `src/lib/money/totals.ts`, is used by the builder, the server snapshot, the
public page and the PDF. Rounding is half away from zero to the cent. See
[money.test.ts](../tests/money.test.ts) and [options.test.ts](../tests/options.test.ts).

## Electrical takeoff

`/takeoff` and the quote builder's Add item sheet both open the takeoff window. Each row is one
home run and one breaker.

- Point types: receptacles, GFCI receptacles, switches, recessed lights and dedicated circuits.
- Wiring methods: NM cable, MC cable, EMT conduit and PVC conduit. Wire size (14, 12, 10, 8 or 6
  AWG) and breaker rating (15, 20, 30, 40 or 50 A) are chosen per circuit.
- Inputs: quantity, average branch length per point, home-run length and a waste percentage.
- Outputs: devices, boxes, plates, wire connectors, cable or three conductors, conduit, couplings,
  connectors, straps, staples, breakers and labor. Materials come from the org price book by SKU
  with the built-in electrical catalog as fallback.
- The generated lines are normal quote sections and remain editable. The standalone page can
  create a quote directly; the sheet inserts the phases into the open quote.

The seed library contains the 54 SKU-backed materials and circuit assemblies for panel upgrades,
20 A receptacle circuits, 15 A lighting circuits, dedicated 30 A circuits and EV charger circuits.

## Bid summary and estimate documents

The quote builder's **Bid summary** sheet is internal. It separates direct materials, labor,
overhead, lost time, total cost, profit, margin and markup, and compares the quote with a target
margin. Overhead, lost-time and target-margin assumptions are stored on the quote and are not part
of the customer acceptance fingerprint. Sell prices can be adjusted for labor, materials or all
lines, for the whole quote or one phase; costs are unchanged. On an accepted quote this clears the
signature with a confirmation. Invoiced and paid quotes are locked.

`/quotes/[id]/documents` prints a Bid summary, Job phase summary, Material list, Quote request or
Purchase order. Quote request and Purchase order accept an optional vendor name. The pages are
print-styled and the app chrome is hidden in print.

## Receivables and statements

`/receivables` groups open invoices by customer with current, 1–30, 31–60, 61–90 and 91+ day aging
buckets, current and overdue totals, search, sort, an open-invoice list and printable statements.
Only sent and partly paid invoices are open receivables: draft invoices are not owed yet and stay
out of aging, statements, the CSV export and the Reports page's outstanding totals. Owners and
admins can export a CSV.

`/receivables/[customerId]` is the statement for one customer. It shows open invoices, aging, the
payments received in a chosen date range and optional finance charges. Finance charges are set in
Business settings (monthly rate, grace period and label). They are calculated for the statement and
do not change an invoice's stored balance. They are calculated as of the statement date, and the
statement's total due includes them. Aging days, statement day boundaries and finance charges use
the business timezone, so a payment late on the last day of a period is included on the right day.

## Templates

A template is a reusable starting point: name, trade, PDF layout, sections and lines, intro, terms,
exclusions, warranty. Templates are tenant-owned and available on every plan.

- Create from scratch or edit an existing template in a full-width side sheet.
- Save an existing quote as a template from the builder's three-dot menu.
- Duplicate, delete, or start a quote directly from a template.
- Templates may contain optional lines; optional lines start unselected when a quote is created.
- Deleting a template never changes quotes already created from it.
- Roles: estimators and above create/edit; owners and admins delete. Viewers read only.
- Validation: name required, at least one section, at least one line with a description. Markup is
  recomputed from cost and price on save; photo URLs are cleared so a template never points at a
  deleted upload.

## Assemblies

An assembly is a bundle of lines plus optional variables, inserted into a quote in one action.

- Name, trade, 0–6 variables (`key`, `label`, default value) and one or more lines.
- A line has description, quantity/formula, unit, cost, price and taxable.
- `qtyFormula` may reference variables: `length * width`, `(length + width) * 2`, `length*height/32`.
  The builder asks for each variable when the assembly is inserted and evaluates the formula with
  the entered values.
- Formulas are validated when the assembly is saved; the stored `qty` is computed from the defaults
  so the record is always usable.
- Create, edit, duplicate, delete. Roles as for templates.
- Deleting an assembly never changes quotes already built from it.

## Version history and restore

Each send pushes a snapshot to `Quote.versions` containing:

- sections and options,
- totals,
- tax rate, discount and deposit,
- intro, terms, exclusions and warranty.

The builder and normal quote reads exclude this heavy field. Version history is read on demand at
`/quotes/[id]/versions`.

- Each version shows when it was sent, its line count, total, options, lines and text blocks.
- "Latest sent" marks the version the builder is currently editing.
- **Restore** replaces the current quote with the snapshot's scope, options and text, and recomputes
  totals. It bumps `editRev`, so a stale tab cannot overwrite it.
- Restoring is an edit:
  - An **accepted** quote loses its signature and returns to `sent` (the customer must re-approve).
  - An **invoiced** or **paid** quote is locked; restore is refused until the invoice is voided.
  - A **declined** quote can be restored, but stays declined until it is sent again; re-sending reopens it.
- Restoring never removes history. Sending again adds a new version.
- Snapshots written before the text/settings fields existed fall back to the quote's current
  settings.

## Customers

- List, search by name/email/phone/company, paginated.
- Create, edit, delete. Deleting is blocked while the customer has quotes.
- Each customer page shows contact details, notes and every quote, with a shortcut to start a quote.
- **CSV import:** client parses the file, the server validates every row with the same schema as the
  form. Columns: `name` (required), `email`, `phone`, `company`, `address`, `address line 2`, `city`,
  `state`, `zip`, `country`, `notes`. Header matching is case-insensitive. Up to 2,000 rows at a
  time; bad rows are skipped and reported by row number. Duplicates are allowed (no merge yet).

## Price book

- Search, add, edit, deactivate. Cost, markup and price stay in sync.
- Fields: name, description, unit, cost, price, markup, taxable, category, trade, SKU, active.
- CSV import/export. Import validates per row and reports errors; export neutralizes spreadsheet
  formula injection.
- Starter prices from trade packs are illustrative US averages, not regional pricing.

## Sending and the customer page

- Send by email (Resend, or a local `.dev-mail/` outbox without a key).
- Share by SMS, WhatsApp, native share or copy link.
- Every send marks the quote sent (if it was a draft/expired) and stores a version snapshot.
- The public page `/q/[token]` needs no login: brand bar, business contact, quote summary, sections,
  optional add-ons, totals, comments, terms, exclusions, warranty, PDF download.
- The customer can accept or decline:
  - Accept requires a typed full name and a drawn signature (PNG data URL). Recorded with IP, user
    agent and time. The customer and contractor receive the signed PDF by email.
  - Decline may include a reason.
  - Comments are shown to the contractor.
- Contractor previews do not count as customer views.
- Drafts return 404 on the public link.
- Expired quotes cannot be accepted; ask for a new validity date and re-send.
- A declined quote can be revised and sent again; re-sending reopens it (status `sent`, decline fields cleared, the decline stays in the activity log).
- A signed quote keeps the acceptance record on the quote and activity page.

## Follow-ups and expiry

- An hourly in-process job (`src/instrumentation.ts` → `server/services/jobs.ts`):
  - marks `sent`/`viewed` quotes past `validUntil` as `expired`;
  - emails a reminder 3 and 7 days after the last send while the quote is unanswered and not
    expired.
- Reminders require the Pro plan and the org's `followUpsEnabled` switch.
- Each reminder is claimed with a conditional update before sending, so overlapping runs cannot
  double-send.
- Re-sending restarts the reminder counter.
- One org-wide switch; no per-quote schedule editor yet.

## Invoices and payments

- One invoice per accepted quote, numbered `INV-{YYYY}-{0001}`, due 14 days after creation.
- Creating an invoice copies exactly the accepted lines (optional lines only if ticked). Items and
  prices on the quote are then locked.
- Email the invoice PDF; record payments by hand (cash, check, card, bank transfer, other) with a
  date and note; remove a mistaken payment (owners/admins).
- Status is derived from the money: draft (not emailed), sent, partially paid, paid, or void.
- Paying in full marks the quote paid. Voiding an unpaid invoice returns the quote to accepted so it
  can be invoiced again.
- The app never collects customer payments.

## Dashboard, reports, team, integrations, billing

- **Dashboard:** open pipeline, won, win rate, viewed, drafts, quotes by status, recent activity,
  getting-started checklist.
- **Reports (Team):** quotes sent/value, win rate, won value/average, collected, 12-month won
  revenue chart, outstanding/overdue invoices, results by person. Months use the org timezone.
- **Team (Team plan for more than one person):** invite by email (single-use, 7 days, email-bound,
  SHA-256 hash stored), roles owner/admin/estimator/viewer, role changes, removal, business switcher
  for people on several teams.
- **Integrations (Team):** QuickBooks Online invoice/customer CSV, private `.ics` calendar feed of
  quote expiry and invoice due dates, up to five signed webhooks (quote sent/viewed/accepted/
  declined, invoice created, payment recorded) with a test button and last delivery status.
- **Notifications:** customer views, accepts, declines, comments, follow-ups and expiry; per-user
  server-side read state; 60-second polling in the header.
- **Billing:** Dodo Payments checkout/portal; only the signed webhook writes `subscription`; plan
  switches are prorated in place; `past_due` keeps access, `on_hold`/`paused`/`cancelled`/`expired`
  fall back to Free.

## Access and tenancy

- Roles: `viewer < estimator < admin < owner`.
  - viewer: read-only pages and builder, no send/save.
  - estimator: create/save/send quotes, customers, price book, templates, assemblies, invoices,
    payments, restore versions.
  - admin: everything except changing admins/owner; delete records, settings, team.
  - owner: one per business; cannot be removed; only owner can create admins.
- Org id always comes from `getTenant()` (session → membership). Never from the request.
- Every repository query is scoped by `organizationId`. Public access is only by the 24-character
  quote token.
- New tenant data carries `organizationId` and has an isolation test.

## Deliberately not included

- Collecting customer payments, deposits or financing (contractors record payments by hand).
- Scheduling, dispatch, jobs, timesheets, checklists.
- Change orders (documented as a roadmap item).
- Deposit invoices / progress invoicing.
- Quote-level file attachments (line photos exist).
- Payment schedule/milestones beyond one deposit amount.
- Tax-inclusive pricing or multiple tax rates.
- AI drafting, even though `lib/limits.ts` reserves an `ai` flag.
- PWA/offline editing.
- Customer merge/archive, tags UI, quote import.

See [FEATURE-AUDIT.md](FEATURE-AUDIT.md) for the reasoning and priority of each gap.
