// Accounts receivable: open invoice aging, customer statements and finance-charge calculations.
import type { OrganizationDoc } from "@/models/Organization";
import type { TenantCtx } from "@/server/tenant";
import { invoicesRepo } from "@/server/repositories/invoices";
import { customersRepo } from "@/server/repositories/customers";
import { balanceOf } from "./invoices";
import { AGE_BUCKETS, ageBucket, daysPastDue, financeCharge, termsFromOrg, type AgeBucket, type FinanceTerms } from "@/lib/finance";

const OPEN_STATUSES = ["sent", "partially_paid"];

export type ReceivableRow = {
  invoiceId: string;
  number: string;
  title: string;
  status: string;
  customerId: string | null;
  customerName: string;
  issuedAt: Date | null;
  dueDate: Date | null;
  total: number;
  amountPaid: number;
  balance: number;
  daysPastDue: number;
  bucket: AgeBucket;
  financeCharge: number;
};

export type ReceivableCustomer = {
  customerId: string | null;
  customerName: string;
  invoiceCount: number;
  rows: ReceivableRow[];
  current: number;
  d1_30: number;
  d31_60: number;
  d61_90: number;
  d91plus: number;
  total: number;
  overdue: number;
  financeCharge: number;
  oldestDue: Date | null;
};

export type AgingResult = {
  rows: ReceivableRow[];
  customers: ReceivableCustomer[];
  totals: { current: number; d1_30: number; d31_60: number; d61_90: number; d91plus: number; total: number; overdue: number; financeCharge: number };
  terms: FinanceTerms;
  asOf: Date;
};

type PopulatedCustomer = { _id?: unknown; name?: string } | null | undefined;

/** Open invoices grouped by customer. Search and sort happen after the tenant-scoped read. */
export async function buildAging(ctx: TenantCtx, org: OrganizationDoc, { asOf = new Date(), q, sort = "balance" }: { asOf?: Date; q?: string; sort?: string } = {}): Promise<AgingResult> {
  const terms = termsFromOrg(org);
  const tz = org.timezone ?? "UTC";
  const invoices = await invoicesRepo.open(ctx);
  const rows: ReceivableRow[] = [];

  for (const inv of invoices) {
    const balance = balanceOf(inv as never);
    if (balance <= 0) continue;
    const c = inv.customerId as unknown as PopulatedCustomer;
    const custId = c && typeof c === "object" && "_id" in c && c._id ? String(c._id) : inv.customerId ? String(inv.customerId) : null;
    const days = daysPastDue(inv.dueDate ?? null, asOf, tz);
    rows.push({
      invoiceId: String(inv._id), number: inv.number, title: inv.title ?? "", status: inv.status ?? "sent", customerId: custId,
      customerName: c && typeof c === "object" && "name" in c ? c.name ?? "No customer" : "No customer",
      issuedAt: inv.sentAt ?? inv.createdAt ?? null, dueDate: inv.dueDate ?? null, total: inv.totals?.total ?? 0, amountPaid: inv.amountPaid ?? 0,
      balance, daysPastDue: days, bucket: ageBucket(days), financeCharge: financeCharge(inv.dueDate ?? null, balance, terms, asOf, tz),
    });
  }

  const byCustomer = new Map<string, ReceivableCustomer>();
  for (const row of rows) {
    const key = row.customerId ?? "none";
    let g = byCustomer.get(key);
    if (!g) {
      g = { customerId: row.customerId, customerName: row.customerName, invoiceCount: 0, rows: [], current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d91plus: 0, total: 0, overdue: 0, financeCharge: 0, oldestDue: null };
      byCustomer.set(key, g);
    }
    g.invoiceCount++;
    g.rows.push(row);
    g.total += row.balance;
    g.financeCharge += row.financeCharge;
    if (row.bucket === "current") g.current += row.balance;
    else if (row.bucket === "1-30") g.d1_30 += row.balance;
    else if (row.bucket === "31-60") g.d31_60 += row.balance;
    else if (row.bucket === "61-90") g.d61_90 += row.balance;
    else g.d91plus += row.balance;
    if (row.dueDate && (!g.oldestDue || row.dueDate < g.oldestDue)) g.oldestDue = row.dueDate;
  }
  let customers = [...byCustomer.values()].map((g) => ({ ...g, overdue: g.total - g.current, rows: [...g.rows].sort((a, b) => (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0)) }));

  const needle = q?.trim().toLowerCase();
  if (needle) customers = customers.filter((g) => g.customerName.toLowerCase().includes(needle) || g.rows.some((r) => r.number.toLowerCase().includes(needle) || r.title.toLowerCase().includes(needle)));
  customers.sort((a, b) => {
    if (sort === "name") return a.customerName.localeCompare(b.customerName);
    if (sort === "oldest") return (a.oldestDue?.getTime() ?? Infinity) - (b.oldestDue?.getTime() ?? Infinity);
    return b.total - a.total || a.customerName.localeCompare(b.customerName);
  });

  const t = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d91plus: 0, total: 0, overdue: 0, financeCharge: 0 };
  for (const g of customers) {
    t.current += g.current; t.d1_30 += g.d1_30; t.d31_60 += g.d31_60; t.d61_90 += g.d61_90; t.d91plus += g.d91plus;
    t.total += g.total; t.financeCharge += g.financeCharge;
  }
  t.overdue = t.total - t.current;
  return { rows: customers.flatMap((g) => g.rows), customers, totals: t, terms, asOf };
}

export type StatementPayment = { paymentId: string; invoiceNumber?: string; amount: number; method: string; paidAt: Date; note?: string };

export type Statement = {
  customer: { id: string; name: string; email?: string | null; phone?: string | null; company?: string | null; address: string | null };
  asOf: Date;
  from: Date;
  to: Date;
  terms: FinanceTerms;
  rows: ReceivableRow[];
  payments: StatementPayment[];
  openBalance: number;
  financeChargeTotal: number;
  totalDue: number;
  paymentsTotal: number;
};

/** One customer's statement: current open invoices, aging and finance charges, plus payments in the period. */
export async function buildStatement(ctx: TenantCtx, org: OrganizationDoc, customerId: string, { from, to, asOf = new Date() }: { from: Date; to: Date; asOf?: Date }): Promise<Statement | null> {
  const customer = await customersRepo.get(ctx, customerId);
  if (!customer) return null;
  const terms = termsFromOrg(org);
  const tz = org.timezone ?? "UTC";
  const invoices = await invoicesRepo.forCustomer(ctx, customerId);
  const open = invoices.filter((i) => OPEN_STATUSES.includes(i.status ?? "") && (i.totals?.total ?? 0) - (i.amountPaid ?? 0) > 0);
  const rows: ReceivableRow[] = open.map((inv) => {
    const balance = balanceOf(inv as never);
    const days = daysPastDue(inv.dueDate ?? null, asOf, tz);
    return {
      invoiceId: String(inv._id), number: inv.number, title: inv.title ?? "", status: inv.status ?? "sent", customerId: String(customer._id), customerName: customer.name,
      issuedAt: inv.sentAt ?? inv.createdAt ?? null, dueDate: inv.dueDate ?? null, total: inv.totals?.total ?? 0, amountPaid: inv.amountPaid ?? 0, balance,
      daysPastDue: days, bucket: ageBucket(days), financeCharge: financeCharge(inv.dueDate ?? null, balance, terms, asOf, tz),
    };
  }).sort((a, b) => (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0));

  const numbers = new Map(invoices.map((i) => [String(i._id), i.number]));
  const payments = await invoicesRepo.paymentsInRange(ctx, invoices.map((i) => String(i._id)), from, to);
  const openBalance = rows.reduce((n, r) => n + r.balance, 0);
  const financeChargeTotal = rows.reduce((n, r) => n + r.financeCharge, 0);
  const paymentsTotal = payments.reduce((n, p) => n + (p.amount ?? 0), 0);
  const a = customer.addresses?.[0];
  const address = a ? [a.line1, a.line2, [a.city, a.region].filter(Boolean).join(", "), a.postalCode].filter(Boolean).join(", ") : null;
  return {
    customer: { id: String(customer._id), name: customer.name, email: customer.email, phone: customer.phone, company: customer.company, address },
    asOf, from, to, terms, rows,
    payments: payments.map((p) => ({ paymentId: String(p._id), invoiceNumber: numbers.get(String(p.invoiceId)), amount: p.amount ?? 0, method: p.method ?? "other", paidAt: p.paidAt ?? new Date(p.createdAt ?? Date.now()), note: p.note ?? undefined })),
    openBalance, financeChargeTotal, totalDue: openBalance + financeChargeTotal, paymentsTotal,
  };
}

export const AGE_LABELS: Record<AgeBucket, string> = { current: "Current", "1-30": "1–30 days", "31-60": "31–60 days", "61-90": "61–90 days", "91+": "91+ days" };
export { AGE_BUCKETS };
