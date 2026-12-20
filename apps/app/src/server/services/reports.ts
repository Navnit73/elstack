import { Quote } from "@/models/Quote";
import { Invoice, Payment } from "@/models/Invoice";
import { Membership } from "@/models/Membership";
import "@/models/User";
import { scoped } from "@/server/repositories/base";
import type { TenantCtx } from "@/server/tenant";
import type { InvoiceStatus, QuoteStatus } from "@/lib/constants";
import { daysPastDue } from "@/lib/finance";

const WON: QuoteStatus[] = ["accepted", "invoiced", "paid"];
const UNPAID: InvoiceStatus[] = ["sent", "partially_paid"];

/** "2026-12" in the org's timezone, so a late-evening acceptance lands in the right month. */
const formatters = new Map<string, Intl.DateTimeFormat>(); // building one is slow; reuse per timezone
const monthKey = (d: Date, tz: string) => {
  let f = formatters.get(tz);
  if (!f) formatters.set(tz, (f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit" })));
  const p = f.formatToParts(d);
  return `${p.find((x) => x.type === "year")!.value}-${p.find((x) => x.type === "month")!.value}`;
};
/** The last `n` month keys ending with the month of `now`. */
export function lastMonths(now: Date, n: number, tz: string) {
  const [y, m] = monthKey(now, tz).split("-").map(Number);
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; });
}

const rate = (won: number, decided: number) => (decided ? Math.round((won / decided) * 1000) / 10 : null);

/** Everything the Reports page shows for one period. Money in minor units, rates in percent with one decimal. */
export async function buildReport(ctx: TenantCtx, { from, to, tz = "UTC", now = new Date() }: { from: Date; to: Date; tz?: string; now?: Date }) {
  const range = { $gte: from, $lt: to };
  const [sent, decided, wonYear, invoices, payments, members] = await Promise.all([
    Quote.find(scoped(ctx, { sentAt: range })).select("createdBy totals").lean(),
    Quote.find(scoped(ctx, { $or: [{ acceptedAt: range }, { declinedAt: range }] })).select("createdBy status totals acceptedAt").lean(),
    // revenue by month is summed in MongoDB: about 13 rows back instead of every won quote of the last 400 days
    Quote.aggregate<{ _id: string; value: number }>([
      { $match: scoped(ctx, { status: { $in: WON }, acceptedAt: { $gte: new Date(now.getTime() - 400 * 86_400_000) } }) },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$acceptedAt", timezone: tz } }, value: { $sum: "$totals.total" } } },
    ]),
    Invoice.find(scoped(ctx, { status: { $in: UNPAID } })).select("totals amountPaid dueDate").lean(),
    Payment.find(scoped(ctx, { paidAt: range })).select("amount").lean(),
    Membership.find({ organizationId: ctx.orgId }).populate<{ userId: { _id: unknown; name?: string; email: string } }>("userId", "name email").lean(),
  ]);

  const won = decided.filter((q) => WON.includes(q.status as QuoteStatus));
  const wonValue = won.reduce((a, q) => a + (q.totals?.total ?? 0), 0);

  const months = lastMonths(now, 12, tz);
  const byMonth = new Map(months.map((k) => [k, 0]));
  for (const r of wonYear) if (byMonth.has(r._id)) byMonth.set(r._id, r.value);

  const people = new Map(members.filter((m) => m.userId).map((m) => [String(m.userId._id), { name: m.userId.name || m.userId.email, sent: 0, won: 0, decided: 0, wonValue: 0 }]));
  const person = (id: unknown) => people.get(String(id));
  for (const q of sent) { const p = person(q.createdBy); if (p) p.sent++; }
  for (const q of decided) {
    const p = person(q.createdBy);
    if (!p) continue;
    p.decided++;
    if (WON.includes(q.status as QuoteStatus)) { p.won++; p.wonValue += q.totals?.total ?? 0; }
  }

  const owed = (i: (typeof invoices)[number]) => Math.max(0, (i.totals?.total ?? 0) - (i.amountPaid ?? 0));
  return {
    quotesSent: sent.length,
    sentValue: sent.reduce((a, q) => a + (q.totals?.total ?? 0), 0),
    won: won.length,
    wonValue,
    winRate: rate(won.length, decided.length),
    averageWon: won.length ? Math.round(wonValue / won.length) : 0,
    revenueByMonth: months.map((k) => ({ month: k, value: byMonth.get(k)! })),
    team: [...people.values()].map((p) => ({ ...p, winRate: rate(p.won, p.decided) })).sort((a, b) => b.wonValue - a.wonValue || b.sent - a.sent),
    outstanding: invoices.reduce((a, i) => a + owed(i), 0),
    overdue: invoices.filter((i) => daysPastDue(i.dueDate, now, tz) > 0).reduce((a, i) => a + owed(i), 0),
    collected: payments.reduce((a, p) => a + (p.amount ?? 0), 0),
  };
}
