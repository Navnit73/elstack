# Elstacks app: architecture plan (Phase 1)

## Folder structure

```
apps/app/
├─ src/
│  ├─ app/
│  │  ├─ (auth)/login, signup        email + password, Google when configured
│  │  ├─ onboarding/                 3-step wizard; loads trade packs
│  │  ├─ (app)/                      signed-in shell (sidebar desktop, bottom tabs mobile)
│  │  │  ├─ dashboard/
│  │  │  ├─ quotes/ new/ [id]/ [id]/preview [id]/activity [id]/versions
│  │  │  ├─ customers/ [id]/
│  │  │  ├─ price-book/  assemblies/  templates/
│  │  │  └─ settings/business, settings/[section]
│  │  ├─ q/[token]/                  public quote page + /pdf download (no login)
│  │  └─ api/auth, api/pdf/[id], api/upload, api/customers, api/price-book(/export)
│  ├─ components/{ui,quote,layout}   shadcn/ui (Base UI) restyled to the flat system
│  ├─ lib/
│  │  ├─ money/        integer minor units, formula parser, THE totals function
│  │  ├─ validators/   Zod schemas shared by client and server
│  │  ├─ db, auth, email, pdf, storage, limits, rate-limit, constants
│  ├─ models/          Mongoose schemas
│  ├─ server/
│  │  ├─ tenant.ts     session -> membership -> org (never from the client)
│  │  ├─ repositories/ every query scoped by organizationId
│  │  ├─ services/     onboarding, quotes (numbering, totals, signature rules),
│  │  │                library (templates, assemblies, version restore), customers (CSV import)
│  │  ├─ action.ts     typed ActionResult wrapper for server actions
│  │  └─ tradePacks.ts 10 trades: price book, assemblies, template
│  ├─ hooks/  types/  middleware.ts  auth.ts
├─ tests/  (Vitest: money, formulas, totals, limits, tenant isolation)
├─ e2e/    (Playwright smoke: sign up -> send -> accept)
├─ scripts/ dev-db.mts, seed.mts
└─ docs/
```

## Conventions

- **Mutations are Server Actions** (`"use server"` files next to each route) that return `ActionResult`. **Client reads** use Route Handlers with TanStack Query (builder search, customer picker); everything else is read in Server Components.
- **Tenancy:** `getTenant()` resolves the org from the session's membership. Repositories take `{ orgId }` and merge it into every filter through `scoped()`. Public pages look quotes up only by a 24-character nanoid token.
- **Money:** integer minor units everywhere; rates in basis points (825 = 8.25%). `computeTotals()` is the only place totals are calculated, and the builder, server snapshot, public page and PDF all call it.
- **Roles:** `viewer < estimator < admin < owner` via `requireRole()`. Library writes (templates, assemblies, price book) are estimator+; deletes are admin+.
- **Quote reads skip `versions`** (`quotesRepo.get`); version history uses `versionList`/`versionData` on demand.

## Schemas (Mongoose)

| Model                               | Key fields                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Indexes                                                                  |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| User                                | name, email (unique), passwordHash (select: false), googleId                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | email                                                                    |
| Organization                        | name, slug, trade[], logoUrl, brandColor, pdfLayout, address, contact, licenseNumber, currency, locale, timezone, default tax/markup/deposit (bps), defaultValidDays, defaultTerms, quoteNumberFormat, stripeAccountId, subscription {plan, status, stripeCustomerId, currentPeriodEnd}                                                                                                                                                                                                                                            | slug                                                                     |
| Membership                          | userId, organizationId, role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | (userId, organizationId) unique                                          |
| Customer                            | organizationId, name, email, phone, company, addresses[], notes, tags[]                                                                                                                                                                                                                                                                                                                                                                                                                                                            | (org, name), text                                                        |
| PriceBookItem                       | organizationId, name, description, unit, unitCost, unitPrice, markupBps, taxable, category, trade, sku, active                                                                                                                                                                                                                                                                                                                                                                                                                     | (org, active, name), text                                                |
| Assembly                            | organizationId, name, trade, variables[{key,label,defaultValue}], items[{priceBookItemId, description, qty, qtyFormula, unit, unitCost, unitPrice, taxable}]                                                                                                                                                                                                                                                                                                                                                                       | (org, name)                                                              |
| QuoteTemplate                       | organizationId, name, trade, sections[], intro, terms, exclusions, warranty, layout; editable in the UI                                                                                                                                                                                                                                                                                                                                                                                                                            | org                                                                      |
| Quote                               | organizationId, number, customerId, createdBy, jobAddress, title, status, sections[{title, items[LineItem]}], options[] (Phase 2), discount, taxRateBps, deposit, paymentSchedule[], validUntil, intro, terms, exclusions, warranty, customerNotes, internalNotes, attachments[], layout, publicToken (unique), totals snapshot, sentAt/viewedAt/acceptedAt/declinedAt, signature {name, imageUrl, ip, ua, at}, comments[], version, versions[] (sections, options, totals, tax/discount/deposit, intro/terms/exclusions/warranty) | (org, number) unique, (org, status, updatedAt), publicToken unique, text |
| LineItem (embedded)                 | description, qty, qtyFormula, unit, unitCost, unitPrice, markupBps, taxable, optional, selected, notes, photoUrls[], priceBookItemId                                                                                                                                                                                                                                                                                                                                                                                               |                                                                          |
| Invoice, Payment                    | Phase 2 shapes defined in `models/Invoice.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | (org, number) unique                                                     |
| ActivityLog                         | organizationId, entity, entityId, action, actor, userId, ip, ua, meta                                                                                                                                                                                                                                                                                                                                                                                                                                                              | (org, createdAt), (org, entityId, createdAt)                             |
| Notification, UploadedFile, Counter | in `models/ActivityLog.ts`; Counter gives atomic per-org quote numbers                                                                                                                                                                                                                                                                                                                                                                                                                                                             | (org, key) unique                                                        |
