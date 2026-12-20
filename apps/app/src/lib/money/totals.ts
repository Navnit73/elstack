// THE totals function. Used by the quote builder, the server (snapshot on save),
// the public quote page and the PDF, so all four always agree.
import { roundMinor, type Bps, type Minor } from "./index";

export type TotalsLine = {
  qty: number;
  unitCost: Minor;
  unitPrice: Minor;
  taxable: boolean;
  optional?: boolean;
  /** For optional lines: included only when the customer selected it. */
  selected?: boolean;
};

export type TotalsInput = {
  sections: { items: TotalsLine[] }[];
  taxRateBps: Bps;
  discount?: { type: "percent" | "fixed"; value: number } | null; // percent in bps, fixed in minor
  deposit?: { type: "percent" | "fixed"; value: number } | null; // same units
};

export type Totals = {
  subtotal: Minor;
  discount: Minor;
  taxableBase: Minor;
  tax: Minor;
  total: Minor;
  cost: Minor;
  margin: Minor;
  marginBps: Bps; // margin as share of (subtotal - discount)
  deposit: Minor;
  optionalTotal: Minor; // value of unselected optional lines, shown as add-ons
};

export const lineTotal = (l: Pick<TotalsLine, "qty" | "unitPrice">): Minor => roundMinor(l.qty * l.unitPrice);
export const lineCost = (l: Pick<TotalsLine, "qty" | "unitCost">): Minor => roundMinor(l.qty * l.unitCost);

/** Sell price from cost and markup (bps). 10000 cost + 2500 bps = 12500. */
export const priceFromMarkup = (unitCost: Minor, markupBps: Bps): Minor => roundMinor(unitCost * (1 + markupBps / 10000));
/** Markup (bps) implied by a cost and a price; 0 when cost is 0. */
export const markupFromPrice = (unitCost: Minor, unitPrice: Minor): Bps =>
  unitCost > 0 ? Math.round(((unitPrice - unitCost) / unitCost) * 10000) : 0;

export function computeTotals(input: TotalsInput): Totals {
  let subtotal = 0, taxableSub = 0, cost = 0, optionalTotal = 0;
  for (const section of input.sections) {
    for (const l of section.items) {
      const t = lineTotal(l);
      if (l.optional && !l.selected) { optionalTotal += t; continue; }
      subtotal += t;
      cost += lineCost(l);
      if (l.taxable) taxableSub += t;
    }
  }

  const d = input.discount;
  let discount = 0;
  if (d && d.value > 0) discount = d.type === "percent" ? roundMinor((subtotal * d.value) / 10000) : d.value;
  discount = Math.min(Math.max(discount, 0), subtotal);

  // Discount is pre-tax and spread across taxable and non-taxable lines by share.
  const taxableBase = subtotal > 0 ? taxableSub - roundMinor((discount * taxableSub) / subtotal) : 0;
  const tax = roundMinor((taxableBase * input.taxRateBps) / 10000);
  const net = subtotal - discount;
  const total = net + tax;
  const margin = net - cost;
  const marginBps = net > 0 ? Math.round((margin / net) * 10000) : 0;

  const dep = input.deposit;
  let deposit = 0;
  if (dep && dep.value > 0) deposit = dep.type === "percent" ? roundMinor((total * dep.value) / 10000) : dep.value;
  deposit = Math.min(Math.max(deposit, 0), total);

  return { subtotal, discount, taxableBase, tax, total, cost, margin, marginBps, deposit, optionalTotal };
}
