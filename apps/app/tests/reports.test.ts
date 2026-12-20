import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { Quote } from "@/models/Quote";
import { Membership } from "@/models/Membership";
import { Invoice, Payment } from "@/models/Invoice";
import { createOrganization } from "@/server/services/onboarding";
import { createQuote } from "@/server/services/quotes";
import { buildReport, lastMonths } from "@/server/services/reports";

let A: { orgId: string; userId: string }, B: { orgId: string; userId: string };
let pat: string;
let org: Awaited<ReturnType<typeof createOrganization>>, orgB: typeof org;
const NOW = new Date("2026-12-15T12:00:00Z");
const day = (d: string) => new Date(`${d}T12:00:00Z`);

beforeAll(async () => {
  await startDb();
  const [u, v, p] = await User.create([{ email: "boss@r.com", name: "Robin Boss" }, { email: "other@r.com" }, { email: "pat@r.com", name: "Pat Estimator" }]);
  org = await createOrganization(String(u._id), { businessName: "Report Co", trades: ["general"], currency: "USD", taxRateBps: 0 });
  orgB = await createOrganization(String(v._id), { businessName: "Other", trades: ["general"], currency: "USD", taxRateBps: 0 });
  A = { orgId: String(org._id), userId: String(u._id) };
  B = { orgId: String(orgB._id), userId: String(v._id) };
  pat = String(p._id);
  await Membership.create({ userId: p._id, organizationId: org._id, role: "estimator" });

  // [author, status, total, sentAt, decidedAt]
  const rows: [string, string, number, string, string | null][] = [
    [A.userId, "accepted", 100000, "2026-12-01", "2026-12-03"],
    [A.userId, "declined", 50000, "2026-12-02", "2026-12-04"],
    [pat, "paid", 300000, "2026-12-05", "2026-12-06"],
    [pat, "sent", 20000, "2026-12-10", null],
    [pat, "accepted", 70000, "2026-10-01", "2026-10-20"], // outside the December window, in the monthly chart
  ];
  for (const [by, status, total, sentAt, decidedAt] of rows) {
    const q = await createQuote({ ...A, userId: by }, org.toObject());
    await Quote.updateOne({ _id: q._id }, { $set: { status, "totals.total": total, sentAt: day(sentAt), ...(decidedAt ? { [status === "declined" ? "declinedAt" : "acceptedAt"]: day(decidedAt) } : {}) } });
  }
  const inv = await Invoice.create({ organizationId: A.orgId, number: "INV-1", status: "partially_paid", totals: { total: 300000 }, amountPaid: 100000, dueDate: day("2026-12-10"), publicToken: "t".repeat(24) });
  await Payment.create({ organizationId: A.orgId, invoiceId: inv._id, amount: 100000, method: "check", paidAt: day("2026-12-08") });
  // A draft invoice is not money owed yet, so it must not inflate outstanding or overdue.
  await Invoice.create({ organizationId: A.orgId, number: "INV-DRAFT", status: "draft", totals: { total: 50000 }, dueDate: day("2026-12-05"), publicToken: "u".repeat(24) });
  await createQuote(B, orgB.toObject()); // a quote in the other org that must never show up in A's report
});
afterAll(stopDb);

describe("reports", () => {
  it("sums the period: sent, won, win rate, money owed and collected", async () => {
    const r = await buildReport(A, { from: day("2026-12-01"), to: day("2027-01-01"), now: NOW });
    expect(r.quotesSent).toBe(4);
    expect(r.won).toBe(2);
    expect(r.wonValue).toBe(400000);
    expect(r.winRate).toBe(66.7); // 2 won of 3 decided
    expect(r.averageWon).toBe(200000);
    expect(r.outstanding).toBe(200000);
    expect(r.overdue).toBe(200000);
    expect(r.collected).toBe(100000);
  });

  it("charts won revenue by month for the last 12 months", async () => {
    const r = await buildReport(A, { from: day("2026-12-01"), to: day("2027-01-01"), now: NOW });
    expect(r.revenueByMonth).toHaveLength(12);
    expect(r.revenueByMonth.at(-1)).toEqual({ month: "2026-12", value: 400000 });
    expect(r.revenueByMonth.find((m) => m.month === "2026-10")!.value).toBe(70000);
    expect(lastMonths(NOW, 3, "UTC")).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(lastMonths(new Date("2027-01-01T03:00:00Z"), 1, "America/New_York")).toEqual(["2026-12"]); // still Dec 31 in New York
  });

  it("splits results by the person who wrote each quote", async () => {
    const r = await buildReport(A, { from: day("2026-12-01"), to: day("2027-01-01"), now: NOW });
    expect(r.team.map((p) => [p.name, p.sent, p.won, p.wonValue, p.winRate])).toEqual([
      ["Pat Estimator", 2, 1, 300000, 100],
      ["Robin Boss", 2, 1, 100000, 50],
    ]);
  });

  it("never mixes in another org's data", async () => {
    const r = await buildReport(B, { from: day("2026-01-01"), to: day("2027-01-01"), now: NOW });
    expect(r.wonValue).toBe(0);
    expect(r.outstanding).toBe(0);
    expect(r.team.map((p) => p.name)).toEqual(["other@r.com"]);
  });
});
