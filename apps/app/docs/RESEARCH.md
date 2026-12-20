# Competitor and contractor research (Dec 2026)

> Historical: this is the Phase 1 desk research that shaped the first build. For the current
> five-product research and market standards, see [COMPETITORS.md](COMPETITORS.md) and
> [FEATURE-AUDIT.md](FEATURE-AUDIT.md) (2026-12-14).

Desk research before building Phase 1. Prices come from vendor pages where available, otherwise from aggregators (Capterra, G2, PricingSaaS); re-check before quoting them publicly.

## Competitors

| Product | Starting price/mo | Quoting strengths | Common complaints |
|---|---|---|---|
| Joist | ~$10 (5 docs), Pro $17, Elite $32 | Phone-first, estimate to invoice, % or $ deposits | Payments/support, single user, re-sign after edits |
| Jobber | Core $29–49, Connect $99–139, Grow $149–199 | Client Hub e-sign approval, deposits, optional items, quote options (beta) | Price creep, features gated to higher tiers (optional items on Grow+) |
| Invoice2go | ~$8–37.50 | Simple estimate to invoice | Price hikes, hard to cancel |
| Houzz Pro | ~$99–399 (unverified) | Templates, takeoffs | Annual contracts, weak mobile |
| Markate | $39.95 | All-in-one small field service | Paid add-ons raise real price |
| Tradify | $47–61 per user | Quote from price list, sign on site | Per-user pricing |
| ServiceM8 | Free 30 jobs, then from $29 | Fast quoting, no per-user fee | Cost scales with jobs |
| JobTread | $199 + $20/user | Deep estimating, cost codes | Heavy for small trades |
| Buildertrend | ~$499+ (sales-led) | Estimates, proposals | Very expensive |
| Contractor+ | Free (5/mo), Pro ~$29–49 | Photos per line | Free tier can't take deposits |
| Quotient | $28 / $48 | Interactive quotes, optional items | Not trade specific |

## What contractors say (themes)

1. Too many screens on a phone; 10–15 taps per quote is unusable on site.
2. Bloat built for big firms.
3. Price creep and tier gating.
4. Per-user and add-on pricing.
5. Cancellation and auto-renew traps.
6. No revision history; a removed scope item had to be retyped.
7. Markup is all-or-nothing instead of per line.
8. No price ranges for ballpark estimates.
9. Payment reliability and fees.
10. Forgotten line items (disposal, permits) cost money.

## Decisions taken into Phase 1

- **One-screen builder** with a sticky totals bar (subtotal, tax, total, deposit, margin).
- **Quick add:** search the price book or type a custom line; quantity steppers plus formulas.
- **Markup:** org default %, overridable per line; cost is never shown to the customer.
- **Optional add-on lines** on every plan (good/better/best options follow in Phase 2).
- **Numbering:** `Q-{YYYY}-{0001}` per org; a version snapshot is kept on every send.
- **Expiry:** default 30 days, editable, shown on the customer page.
- **Signature cleared** if a sent or accepted quote's line items change.
- **Deposit defaults by trade** (service trades 0%, remodel/GC 25%, roofing/concrete/flooring 40%), editable per quote. Deposit caps vary by state (for example California: lesser of $1,000 or 10% for home improvement); a warning is planned for Phase 2 when deposits are collected.
- **Terms blocks:** default terms per org; saved snippets later.

Deferred: scheduling, takeoffs, supplier feeds, financing, change orders, AI drafting (Phase 4).
