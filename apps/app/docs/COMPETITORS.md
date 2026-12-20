# Competitor research: contractor quoting software

Research date: **2026-12-14**. Sources are vendor pages and public review sites, linked at the
bottom. Prices are USD list prices from that date and change often; treat them as a snapshot, not
as a quote to customers.

The goal of this pass was narrow: find the features that are **table stakes for contractor
quoting**, the workflows contractors expect, and the gaps Elstacks can close without turning
into a full field-service suite.

## The five products

| Product                | Best fit                                                                     | Starting list price (2026-12-14)                                                                                                                    | Quoting strengths                                                                                                                                                                                                                                                                                | What reviewers complain about                                                                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Jobber**             | Growing home-service and trade businesses (2–50 people)                      | Core from **$29/mo** annual, Connect **$139/mo**, Grow **$199/mo** (annual prepaid)                                                                 | Client Hub quote approval with signature, optional line items, deposits and payment schedules, markups, line-item images, quote templates, automated quote/estimate follow-ups (Connect), advanced quote customization (Grow), quote→job→invoice, progress invoicing, sales pipeline, client hub | Price creep and tier gating; mobile quote creation feels clunky to some reviewers; custom/unknown-scope jobs are harder than cookie-cutter work; quote→job→invoice state can feel rigid |
| **Housecall Pro**      | Home-service pros: plumbing, HVAC, electrical, cleaning, remodeling          | Basic **$79/mo** (1 user), Essentials **$229/mo**, MAX **$399/mo** (industry page; promos vary)                                                     | Estimates/proposals, good/better/best, price book with flat-rate pricing, job costing, pipeline, online booking, invoicing, payments, consumer financing, review management, AI team                                                                                                             | Expensive at the tiers that include sales/proposal tools; support escalation quality; breadth can feel heavy for a small shop                                                           |
| **Joist**              | Solo contractors and small crews; phone-first estimating/invoicing           | Basics **$7.50/mo** annual ($10 monthly, 5 documents), Pro **$12.75/mo** annual ($17 monthly), Elite **$24/mo** annual ($32 monthly)                | Estimates from the jobsite, line items/markups/taxes, estimate→invoice in one tap, saved templates, line-item photos/files, digital signatures, deposits, expiration dates, change orders (Elite), client activity, AI writing, QuickBooks sync                                                  | Payment/support issues reported historically; single-user workflows; limited advanced estimating; change orders gated to Elite                                                          |
| **ServiceM8**          | Trades and service businesses that want jobs + quoting in one mobile app     | Free **$0** (30 jobs, 1 user), Starter **$29/mo** (50 jobs), Growing **$79/mo** (150), Premium **$149/mo** (500), Premium Plus **$349/mo** (1,500+) | Quote options, online acceptance, e-signature, quote follow-ups, proposals, bundles, job costing, markup billing, deposits, partial/progress invoices, recurring jobs, scheduling, checklists, forms, photos, payments, online booking, AI helper                                                | Job-count pricing scales with volume; some features are paid add-ons (Office Agent); older Apple-first history; sophisticated estimating is not the focus                               |
| **Contractor Foreman** | Construction/remodeling contractors who want many modules for one flat price | From **$49/mo**, unlimited users and projects (100-day money-back guarantee)                                                                        | Estimating/proposals from a stored price list, e-signature approval from a phone, change orders, scheduling, project management, daily logs, time cards, expenses, RFIs, submittals, invoicing, QuickBooks, client portal                                                                        | Breadth over polish; dense setup and UI; less "send a quote in 60 seconds on a phone" than Jobber/Joist                                                                                 |

## Feature matrix

Legend: **✓** shipped and prominent, **P** partial or add-on/tier-gated, **—** not a stated feature.
This is a comparison of _quoting-related_ capabilities only; all five also do scheduling, invoicing
and payments to varying degrees. The Elstacks column reflects the end of the 2026-12-14 pass;
[FEATURE-AUDIT.md](FEATURE-AUDIT.md) has the pre-pass gap list.

| Capability                                    | Jobber      | Housecall Pro | Joist          | ServiceM8 | Contractor Foreman | Elstacks (after this pass)     |
| --------------------------------------------- | ----------- | ------------- | -------------- | --------- | ------------------ | ------------------------------ |
| Mobile-first quote builder                    | ✓           | ✓             | ✓              | ✓         | P                  | ✓                              |
| Sections / grouped scope                      | ✓           | ✓             | P              | ✓         | ✓                  | ✓                              |
| Line items with qty, unit, price              | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| Quantity formulas / takeoff math              | P           | P             | —              | P         | ✓                  | ✓                              |
| Price book / flat-rate pricing                | ✓           | ✓             | P              | ✓         | ✓                  | ✓                              |
| Reusable assemblies / bundles / kits          | P           | ✓             | —              | ✓         | ✓                  | ✓                              |
| Saved quote templates                         | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| Good/better/best options                      | ✓ (Grow)    | ✓             | —              | ✓         | P                  | ✓                              |
| Optional add-on line items                    | ✓ (Grow)    | ✓             | —              | ✓         | P                  | ✓                              |
| Line-item photos / files                      | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓ (photos)                     |
| Quote-level attachments                       | ✓           | ✓             | ✓              | ✓         | ✓                  | — (field only)                 |
| Per-line markup / margin                      | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| Tax                                           | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| Discounts                                     | ✓           | ✓             | P              | ✓         | ✓                  | ✓                              |
| Deposit                                       | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓ (shown)                      |
| Payment schedule / milestones                 | ✓           | P             | P              | ✓         | ✓                  | — (field only)                 |
| Expiration date                               | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| E-signature / online acceptance               | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| Acceptance audit record (name/time/IP/device) | ✓           | ✓             | P              | ✓         | ✓                  | ✓                              |
| Declines with reason                          | ✓           | P             | P              | P         | P                  | ✓                              |
| Customer comments on quote                    | ✓           | ✓             | P              | ✓         | P                  | ✓                              |
| View tracking / notifications                 | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| Automated follow-ups                          | ✓ (Connect) | ✓             | P              | ✓         | P                  | ✓                              |
| Branded PDF, multiple layouts                 | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| Quote revision history                        | ✓           | P             | P              | P         | P                  | ✓                              |
| Change orders                                 | P           | P             | ✓ (Elite)      | P         | ✓                  | —                              |
| Quote→invoice without re-entry                | ✓           | ✓             | ✓              | ✓         | ✓                  | ✓                              |
| Partial payments / progress invoicing         | ✓           | ✓             | P              | ✓         | ✓                  | P (payments)                   |
| Deposit invoice                               | ✓           | P             | P              | ✓         | ✓                  | —                              |
| Terms / exclusions / warranty                 | ✓           | ✓             | P              | ✓         | ✓                  | ✓                              |
| Customer import                               | ✓           | ✓             | P              | ✓         | ✓                  | ✓ (CSV)                        |
| Customer tags / segmentation                  | ✓           | ✓             | P              | P         | P                  | P (field only)                 |
| Team roles / multiple users                   | ✓           | ✓             | —              | ✓         | ✓                  | ✓                              |
| Reporting                                     | ✓           | ✓             | ✓ (Elite)      | ✓         | ✓                  | ✓                              |
| Accounting / calendar / webhook integrations  | ✓           | ✓             | ✓ (QuickBooks) | ✓         | ✓                  | ✓ (CSV/.ics/webhooks)          |
| AI writing / drafting                         | ✓           | ✓             | ✓              | ✓         | P                  | —                              |
| Scheduling / dispatch / jobs                  | ✓           | ✓             | ✓              | ✓         | ✓                  | — (out of scope)               |
| Payments / financing                          | ✓           | ✓             | ✓              | ✓         | P                  | — (deliberately not collected) |

## What the market treats as standard

Across the five products and contractor-facing guidance, these are the expectations for a quoting
tool, not differentiators:

1. **Quote in minutes, on a phone.** The estimate is written on site, before leaving the driveway.
   Every product leads with speed and mobile use; reviewers punish multi-screen flows.
2. **Reusable content.** A price book plus saved templates/assemblies is how repeat work stays
   consistent. A read-only library is a demo feature, not a workflow.
3. **A clear scope.** Sections, quantities with units, itemized prices, line notes and photos.
   Homeowners are told to reject lump sums with no breakdown.
4. **Options and add-ons.** Good/better/best and optional lines let the customer trade up without a
   second quote. Jobber gates optional items to Grow; Housecall Pro and ServiceM8 include both.
5. **Deposits, milestones and expiration.** Contractors need cash before materials and a deadline
   that creates urgency. Deposit percentages are trade- and state-dependent; the quote must show the
   amount plainly.
6. **Online approval with a real audit trail.** Typed name plus signature, timestamped, with
   IP/device, stored with the quote. A PDF alone is not enough for a disputed job.
7. **Branded output.** Logo, license number, tax ID, terms, exclusions, warranty. The PDF and the
   online page must agree.
8. **Follow-up that does not depend on memory.** View notifications and automatic reminders at 3/7
   days are standard in the paid tiers.
9. **Quote → invoice without retyping.** Accepted scope becomes the invoice; partial payments and
   deposits are tracked. Progress invoicing is common on larger jobs.
10. **Revision history and change control.** Re-sends create versions; accepted scope is locked;
    later work is a signed change order rather than an edited original.
11. **One customer record.** Quote history, contact details, and import from a spreadsheet or
    another tool. Switching costs are high when customer data is trapped.
12. **Legal protection.** Terms, exclusions ("not included"), warranty, deposit and change-order
    terms, and a signature record. Guidance for homeowners explicitly tells them to read these.
13. **Team and reporting.** Roles, per-person performance, win rate, pipeline value, outstanding
    balances. Even solo shops expect to add a helper without buying another product.
14. **Integrations.** Accounting export/sync, calendar, and webhooks. CSV is acceptable at the low
    end; direct sync is the premium expectation.

## Recurring complaints and their design implications

| Complaint                                           | What it means for our product                                                                                              |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| "Too many taps to build a quote on a phone"         | Keep the one-screen builder, sticky totals, search-first add item, and autosave. Don't add wizard steps to existing flows. |
| "Bloat built for big firms"                         | Add focused quoting features, not dispatch/payroll. Put advanced fields behind expandable details.                         |
| "Price creep / features gated to higher tiers"      | Keep the quoting core in every paid tier; gate only automation and team-scale features (as today).                         |
| "Lost work when a quote is edited after acceptance" | Keep the signature-clearing rule and add visible version history with restore.                                             |
| "A removed scope item had to be retyped"            | Templates, assemblies and version restore must make reuse one tap.                                                         |
| "Markup is all-or-nothing"                          | Per-line markup is already a strength; keep it visible.                                                                    |
| "Forgot disposal/permits on the quote"              | Templates/assemblies should carry the boring lines; exclusions should be explicit.                                         |
| "No revision history"                               | Show the snapshots already stored on every send.                                                                           |
| "Cannot import my customers"                        | CSV import is the low-friction answer; direct sync is a later integration.                                                 |
| "Support/payments reliability"                      | Out of scope for this pass; we do not collect customer payments.                                                           |

## Where Elstacks should compete

Elstacks's existing edge is a **fast, opinionated quoting flow**: one screen, autosave with
conflict protection, integer money, shared totals, options, signature, follow-ups, and a clean
public page. The research says the missing pieces are not new categories; they are the **library and
history workflows around the quote**:

- Templates that contractors can actually create, edit, duplicate and delete.
- Assemblies they can build and maintain, not just receive from a trade pack.
- Revision history they can inspect and restore.
- Exclusions and warranty on the quote, not only on a template record.
- Customer import, so switching from Jobber/Joist/a spreadsheet is not a data-entry tax.

Those five are implemented in this pass. The remaining gaps are recorded in
[FEATURE-AUDIT.md](FEATURE-AUDIT.md) with a recommendation and priority.

## Sources

- Jobber pricing — https://www.getjobber.com/pricing/
- Jobber features — https://www.getjobber.com/features/
- Jobber quote basics — https://help.getjobber.com/hc/en-us/articles/115009378727-Quote-Basics
- Jobber quote approvals — https://help.getjobber.com/en/articles/quote-approvals/
- Housecall Pro features — https://www.housecallpro.com/features/
- Housecall Pro estimating — https://www.housecallpro.com/features/estimating-software/
- Housecall Pro pricing — https://www.housecallpro.com/pricing
- Joist estimating — https://www.joist.com/features/estimates/
- Joist pricing — https://www.joist.com/pricing/
- ServiceM8 pricing and feature comparison — https://www.servicem8.com/pricing
- Contractor Foreman — https://contractorforeman.com/
- Software Advice electrical contractor comparison — https://www.softwareadvice.com/construction/electrical-contractor-comparison/
- Capterra Jobber reviews — https://www.capterra.in/reviews/127994/jobber
- Capterra Jobber vs Aspire — https://www.capterra.com/compare/127994-161544/Jobber-vs-Aspire
- Deepsel Jobber vs Housecall Pro — https://usedeepsel.com/jobber-vs-housecall-pro/
- Novo: contractor invoice fields and deposits — https://www.novo.co/invoicing/general-contractors
- Baeumler Approved: how to read a contractor quote — https://www.baeumlerapproved.ca/resources/how-to-read-a-contractor-quote-line-by-line
- Jestor: estimate follow-ups and conversion — https://blog.jestor.com/estimate-follow-ups-conversion-field-services/
