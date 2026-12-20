# API and action reference

Elstacks is a server-rendered Next.js app. There is **no public REST API for third parties**.
The surfaces below are the internal contracts the app itself uses. Anything marked "Route Handler"
is an HTTP endpoint; anything marked "Server Action" is a typed RPC called from a client component.

Conventions:

- Server actionss return `ActionResult`: `{ ok: true, data }` or `{ ok: false, error, code?, fieldErrors? }`.
- Success is the only case with `data`. Errors that are safe to show carry one of the names in
  `EXPECTED` in `src/server/action.ts` (`NotFoundError`, `ForbiddenError`, `PlanLimitError`,
  `RateLimitError`, `QuoteClosedError`, `ConflictError`, `UserError`, `InvoiceError`, `TeamError`,
  `IntegrationError`, `BillingError`, `LibraryError`). Everything else becomes "Something went
  wrong."
- Mutations call `getTenant()` and `requireRole()` before writing. The org id is never accepted from
  the caller.
- Every list/detail read is scoped by `organizationId` in the repository layer.
- Input schemas live in `src/lib/validators/index.ts`; client and server share them.

## Server actions

### Auth and onboarding

| Action               | Access            | Input                                             | Effect                                                 |
| -------------------- | ----------------- | ------------------------------------------------- | ------------------------------------------------------ |
| `signupAction`       | public            | `FormData` with name, email, password             | Creates the user, hashes the password, signs in        |
| `loginAction`        | public            | `FormData` with email, password                   | Credentials sign-in, rate-limited                      |
| `googleAction`       | public            | —                                                 | Starts Google OAuth when configured                    |
| `completeOnboarding` | signed-in, no org | business name, trades, logo, currency, tax, terms | Creates org + membership, seeds trade packs, redirects |

### Quotes

| Action                      | Access     | Input                                 | Effect                                                                                                      |
| --------------------------- | ---------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `newQuoteAction`            | estimator+ | `{ templateId?, customerId? }`        | Creates a numbered quote, applies a template, redirects to the builder                                      |
| `saveQuoteAction`           | estimator+ | `id`, `QuoteSaveInput`, `baseRev`     | Recomputes totals, applies options/signature rules, optimistic concurrency; returns status, totals, editRev |
| `duplicateQuoteAction`      | estimator+ | `id`                                  | Copies scope/text/options (options only if the plan has them), redirects                                    |
| `deleteQuoteAction`         | admin+     | `id`                                  | Deletes the quote, redirects                                                                                |
| `saveQuoteAsTemplateAction` | estimator+ | `id`, optional `name`                 | Copies the quote's scope and text blocks into a new template; returns template id                           |
| `restoreVersionAction`      | estimator+ | `id`, `version` (positive integer)    | Restores that snapshot; clears a signature; refuses invoiced/paid                                           |
| `sendQuoteAction`           | estimator+ | `id`, `{ to, message? }`              | Sends email, marks sent, pushes a version snapshot, rate-limited 30/hour/org                                |
| `markSharedAction`          | estimator+ | `id`, `"sms" \| "whatsapp" \| "link"` | Marks a draft/expired quote sent when shared                                                                |

### Templates

| Action                    | Access     | Input                         | Effect                                                               |
| ------------------------- | ---------- | ----------------------------- | -------------------------------------------------------------------- |
| `saveTemplateAction`      | estimator+ | `id \| null`, `TemplateInput` | Creates/updates a template; validates sections and recomputes markup |
| `deleteTemplateAction`    | admin+     | `id`                          | Deletes the template (quotes already made from it stay)              |
| `duplicateTemplateAction` | estimator+ | `id`                          | Copies it with " (copy)" in the name; returns new id                 |

### Assemblies

| Action                    | Access     | Input                         | Effect                                                               |
| ------------------------- | ---------- | ----------------------------- | -------------------------------------------------------------------- |
| `saveAssemblyAction`      | estimator+ | `id \| null`, `AssemblyInput` | Creates/updates; validates formulas and computes `qty` from defaults |
| `deleteAssemblyAction`    | admin+     | `id`                          | Deletes the assembly                                                 |
| `duplicateAssemblyAction` | estimator+ | `id`                          | Copies it with " (copy)"; returns new id                             |

### Customers and price book

| Action                      | Access     | Input                                       | Effect                                                                             |
| --------------------------- | ---------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| `saveCustomerAction`        | estimator+ | `id \| null`, `CustomerInput`               | Creates/updates                                                                    |
| `importCustomersAction`     | estimator+ | parsed CSV rows (`Record<string,string>[]`) | Validates each row, inserts the good ones, returns `{ imported, skipped, errors }` |
| `deleteCustomerAction`      | admin+     | `id`                                        | Refuses if the customer has quotes                                                 |
| `savePriceBookItemAction`   | estimator+ | `id \| null`, `PriceBookItemInput`          | Creates/updates                                                                    |
| `deletePriceBookItemAction` | admin+     | `id`                                        | Deletes                                                                            |
| `importPriceBookAction`     | estimator+ | parsed CSV rows                             | Validates per row, inserts good rows, reports skipped                              |

### Invoices

| Action                | Access     | Input                                            | Effect                                                      |
| --------------------- | ---------- | ------------------------------------------------ | ----------------------------------------------------------- |
| `createInvoiceAction` | estimator+ | `quoteId`                                        | Copies accepted lines, numbers the invoice, locks the quote |
| `recordPaymentAction` | estimator+ | `invoiceId`, `{ amount, method, paidAt, note? }` | Records payment, updates status and quote paid state        |
| `deletePaymentAction` | admin+     | `invoiceId`, `paymentId`                         | Removes a payment and recalculates                          |
| `voidInvoiceAction`   | admin+     | `invoiceId`                                      | Voids an unpaid invoice, unlocks the quote                  |
| `sendInvoiceAction`   | estimator+ | `invoiceId`, `{ to?, message? }`                 | Emails the invoice PDF                                      |

### Settings, team, integrations, billing, notifications

| Action                                                           | Access            | Input            | Effect                                                        |
| ---------------------------------------------------------------- | ----------------- | ---------------- | ------------------------------------------------------------- |
| `saveBusinessAction`                                             | admin+            | `brandingSchema` | Business details, branding, quote defaults, follow-ups switch |
| `inviteAction`                                                   | admin+            | email, role      | Creates a single-use, 7-day, email-bound invite               |
| `revokeInviteAction`                                             | admin+            | invite id        | Cancels an unused invite                                      |
| `changeRoleAction`                                               | admin/owner rules | member id, role  | Owner is immutable; only owner makes admins                   |
| `removeMemberAction`                                             | admin/owner rules | member id        | Removes access                                                |
| `switchOrgAction`                                                | member            | org id           | Sets the `qe_org` cookie after checking membership            |
| `acceptInviteAction`                                             | signed-in         | token            | Joins the org                                                 |
| `resetCalendarAction`                                            | admin+            | —                | Rotates the private `.ics` token                              |
| `addWebhookAction` / `removeWebhookAction` / `testWebhookAction` | admin+            | url/events or id | Manages up to 5 signed webhooks                               |
| `upgradeAction` / `portalAction`                                 | admin+            | plan             | Creates Dodo checkout or customer-portal session              |
| `markNotificationsSeenAction`                                    | member            | —                | Sets the membership's seen-at time                            |

### Public quote

| Action          | Access         | Input                  | Effect                                                                          |
| --------------- | -------------- | ---------------------- | ------------------------------------------------------------------------------- |
| `decideAction`  | public (token) | `publicDecisionSchema` | Accept (typed name + PNG signature) or decline; records IP/UA/time; emails PDFs |
| `commentAction` | public (token) | `{ token, body }`      | Adds a customer comment                                                         |

## Route handlers

| Method     | Path                               | Auth               | Purpose                                                        |
| ---------- | ---------------------------------- | ------------------ | -------------------------------------------------------------- |
| `GET`      | `/api/health`                      | public             | Pings MongoDB; used by deploy and PM2 health checks            |
| `GET`      | `/api/notifications`               | session            | Recent customer/automatic events + unread count                |
| `GET`      | `/api/customers?q=`                | session            | Customer picker search                                         |
| `GET`      | `/api/price-book?q=`               | session            | Quote-builder search: price book + assemblies                  |
| `GET`      | `/api/price-book/export`           | session            | CSV export                                                     |
| `GET`      | `/api/export/customers`            | owner/admin        | Customer CSV (address, contact, tags)                          |
| `GET`      | `/api/export/quickbooks`           | owner/admin + Team | QuickBooks Online invoice CSV                                  |
| `GET`      | `/api/public/calendar/[token].ics` | token              | Private calendar feed (quote expiry, invoice due dates)        |
| `GET`      | `/api/pdf/[id]`                    | session/tenant     | Quote PDF (optionally `?download`)                             |
| `GET`      | `/api/invoices/[id]/pdf`           | session/tenant     | Invoice PDF (`?download`)                                      |
| `GET`      | `/q/[token]/pdf`                   | public token       | Customer PDF download                                          |
| `POST`     | `/api/upload`                      | session            | Returns a presigned/local upload URL; JPG/PNG/WebP/HEIC ≤ 8 MB |
| `PUT`      | `/api/upload/local?key&exp&sig`    | HMAC               | Local-disk upload target; dev/small deployments                |
| `POST`     | `/api/payments/webhook`            | Dodo signature     | The only writer of `subscription`                              |
| `GET/POST` | `/api/auth/[...nextauth]`          | Auth.js            | Sign-in, callback, session                                     |

### Upload flow

1. `POST /api/upload` with `{ contentType, size, kind: "logo" | "photo" }`.
2. The response is `{ uploadUrl, publicUrl }`.
3. The browser `PUT`s the file bytes to `uploadUrl` with the same content type.
4. Store `publicUrl`.

Without `S3_*`, the URL points at `/api/upload/local`, which checks an HMAC over `key:exp` and
writes into `UPLOAD_DIR` (production) or `public/uploads` (dev).

## Public quote page

| Method | Path             | Purpose                                                                    |
| ------ | ---------------- | -------------------------------------------------------------------------- |
| `GET`  | `/q/[token]`     | Public quote page; tracks a view unless the visitor is a member of the org |
| `GET`  | `/q/[token]/pdf` | PDF of the current quote                                                   |

The token is a 24-character nanoid. Drafts return 404. No other public route can read a quote.

## Webhook payloads (outgoing)

Configured in **Settings, Integrations** (Team plan). Delivery is a `POST` with a JSON body:

```json
{
  "id": "b4f0c1d2e3a49586778899aabbccddee",
  "type": "quote.accepted",
  "createdAt": "2026-12-14T09:00:00.000Z",
  "data": {
    "quoteId": "6b1f...",
    "number": "Q-2026-0001",
    "title": "Kitchen remodel",
    "status": "accepted",
    "total": 1250000,
    "currency": "USD"
  }
}
```

Events: `quote.sent`, `quote.viewed`, `quote.accepted`, `quote.declined`, `invoice.created`,
`payment.recorded` (plus `ping` from the Test button). Headers: `X-Elstacks-Event: <type>` and
`X-Elstacks-Signature: t=<unix>,v1=<HMAC-SHA256("t.body")>`; verify with the hook's secret. Only
public `https://` URLs are accepted, and only one attempt is made per event (5 s timeout,
`redirect: manual`). `total` is in minor units. Invoice events add `amountPaid`.

## Dodo Payments webhook (incoming)

`POST /api/payments/webhook` verifies the Standard Webhooks signature with
`DODO_PAYMENTS_WEBHOOK_KEY`, matches the organization by `metadata.orgId` (then by subscription id),
and updates `subscription.plan/status/currentPeriodEnd`. Events older than `subscription.eventAt`
are ignored. It is public in `authConfig` but must stay signature-checked.

## Error and status codes

| Code/name          | Meaning                                                              | UI                          |
| ------------------ | -------------------------------------------------------------------- | --------------------------- |
| `NotFoundError`    | Quote/customer/template/etc. not in this org, or a draft public link | 404 page or toast           |
| `ForbiddenError`   | Role too low                                                         | Toast                       |
| `PlanLimitError`   | Monthly cap or feature not in plan                                   | Upgrade message             |
| `ConflictError`    | Builder save raced another tab/device                                | Stop autosave, offer reload |
| `QuoteClosedError` | Expired, accepted-locked or invoiced-locked quote                    | Toast                       |
| `InvoiceError`     | Bad payment amount, void with payments, etc.                         | Toast                       |
| `LibraryError`     | Template/assembly validation (empty, bad formula)                    | Toast                       |
| `RateLimitError`   | Auth/send/upload rate limit                                          | Toast                       |
| `ZodError`         | Form validation                                                      | Field errors                |

Quote statuses: `draft`, `sent`, `viewed`, `accepted`, `declined`, `expired`, `invoiced`, `paid`.
Invoice statuses: `draft`, `sent`, `partially_paid`, `paid`, `void`.
