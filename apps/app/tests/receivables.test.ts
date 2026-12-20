import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { nanoid } from "nanoid";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { Invoice, Payment } from "@/models/Invoice";
import { Customer } from "@/models/Customer";
import { Organization } from "@/models/Organization";
import { createOrganization } from "@/server/services/onboarding";
import { buildAging, buildStatement } from "@/server/services/receivables";
import { ageBucket, dateKeyInTz, daysPastDue, financeCharge, monthStartKeyInTz, termsFromOrg, zonedDayEnd, zonedDayStart } from "@/lib/finance";

const AS_OF = new Date("2026-12-15T12:00:00Z");
const date = (d: string) => new Date(`${d}T12:00:00Z`);

describe("receivables helpers", () => {
  it("buckets days past due and charges interest after the grace period", () => {
    expect(daysPastDue(date("2026-12-20"), AS_OF)).toBe(-5);
    expect(ageBucket(-5)).toBe("current");
    expect(ageBucket(1)).toBe("1-30");
    expect(ageBucket(31)).toBe("31-60");
    expect(ageBucket(61)).toBe("61-90");
    expect(ageBucket(91)).toBe("91+");

    const terms = { enabled: true, monthlyBps: 150, graceDays: 10, caption: "Finance charge" };
    expect(financeCharge(date("2026-11-25"), 80000, terms, AS_OF)).toBe(400); // 20 days late, 10 chargeable
    expect(financeCharge(date("2026-11-25"), 80000, { ...terms, graceDays: 25 }, AS_OF)).toBe(0);
    expect(financeCharge(date("2026-11-25"), 80000, { ...terms, enabled: false }, AS_OF)).toBe(0);
    expect(termsFromOrg({ financeChargeEnabled: true, financeChargeBps: 200, financeChargeGraceDays: 5 }).monthlyBps).toBe(200);
  });

  it("uses the business timezone for calendar days and statement day boundaries", () => {
    const beforeMidnightUtc = new Date("2026-12-16T02:00:00Z");
    expect(dateKeyInTz(beforeMidnightUtc, "America/New_York")).toBe("2026-12-15");
    expect(daysPastDue(date("2026-12-15"), beforeMidnightUtc, "America/New_York")).toBe(0);
    expect(daysPastDue(date("2026-12-15"), beforeMidnightUtc, "UTC")).toBe(1);
    expect(zonedDayStart("2026-12-15", "America/New_York").toISOString()).toBe("2026-12-15T05:00:00.000Z");
    expect(zonedDayEnd("2026-12-15", "America/New_York").toISOString()).toBe("2026-12-16T04:59:59.999Z");
    expect(zonedDayStart("2026-07-15", "America/New_York").toISOString()).toBe("2026-07-15T04:00:00.000Z");
    expect(zonedDayEnd("2026-07-15", "America/New_York").toISOString()).toBe("2026-07-16T03:59:59.999Z");
    // Daylight-saving transitions make a local day 23 or 25 hours; the end must still be local midnight.
    expect(zonedDayEnd("2026-03-08", "America/New_York").toISOString()).toBe("2026-03-09T03:59:59.999Z");
    expect(zonedDayEnd("2026-11-01", "America/New_York").toISOString()).toBe("2026-11-02T04:59:59.999Z");
    expect(monthStartKeyInTz(beforeMidnightUtc, "America/New_York")).toBe("2026-12-01");
  });
});

let A: { orgId: string; userId: string };
let org: Awaited<ReturnType<typeof createOrganization>>;
let x: string, y: string;

beforeAll(async () => {
  await startDb();
  const u = await User.create({ email: "ar@example.com" });
  org = await createOrganization(String(u._id), { businessName: "Volt Electric", trades: ["electrical"], currency: "USD", taxRateBps: 0 });
  A = { orgId: String(org._id), userId: String(u._id) };
  await Organization.updateOne({ _id: org._id }, { $set: { financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10 } });
  const [cx, cy] = await Customer.create([
    { organizationId: org._id, name: "Zed Electric" },
    { organizationId: org._id, name: "Alpha Builders" },
  ]);
  x = String(cx._id); y = String(cy._id);
  const base = (customerId: string, number: string, over: Record<string, unknown>) => ({
    organizationId: org._id, customerId, number, title: `Job ${number}`, publicToken: nanoid(24), sections: [], taxRateBps: 0,
    totals: { total: 100000, subtotal: 100000 }, amountPaid: 0, ...over,
  });
  const docs = await Invoice.create([
    base(x, "INV-A", { status: "sent", total: 100000, dueDate: date("2026-12-25"), sentAt: date("2026-12-01") }),
    base(x, "INV-B", { status: "partially_paid", totals: { total: 100000, subtotal: 100000 }, amountPaid: 20000, dueDate: date("2026-11-25"), sentAt: date("2026-11-01") }),
    base(y, "INV-C", { status: "sent", totals: { total: 50000, subtotal: 50000 }, dueDate: date("2026-11-01"), sentAt: date("2026-10-20") }),
    base(y, "INV-D", { status: "paid", totals: { total: 40000, subtotal: 40000 }, amountPaid: 40000, dueDate: date("2026-11-01") }),
    base(y, "INV-E", { status: "void", totals: { total: 30000, subtotal: 30000 }, dueDate: date("2026-11-01") }),
    base(y, "INV-F", { status: "draft", totals: { total: 30000, subtotal: 30000 }, dueDate: date("2026-11-01") }),
  ]);
  await Payment.create({ organizationId: org._id, invoiceId: docs[1]._id, amount: 20000, method: "check", paidAt: date("2026-12-10") });
});
afterAll(stopDb);

describe("aging and statements", () => {
  it("groups sent invoices by customer, ages balances and excludes drafts", async () => {
    const a = await buildAging(A, { ...org.toObject(), financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10 }, { asOf: AS_OF });
    expect(a.totals).toMatchObject({ total: 230000, current: 100000, d1_30: 80000, d31_60: 50000, overdue: 130000, financeCharge: 1250 });
    expect(a.customers.map((c) => [c.customerName, c.total])).toEqual([["Zed Electric", 180000], ["Alpha Builders", 50000]]);
    expect(a.rows.map((r) => [r.number, r.balance, r.bucket, r.financeCharge])).toEqual([
      ["INV-B", 80000, "1-30", 400],
      ["INV-A", 100000, "current", 0],
      ["INV-C", 50000, "31-60", 850],
    ]);

    const search = await buildAging(A, { ...org.toObject(), financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10 }, { asOf: AS_OF, q: "alpha" });
    expect(search.customers.map((c) => c.customerName)).toEqual(["Alpha Builders"]);

    const byName = await buildAging(A, { ...org.toObject(), financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10 }, { asOf: AS_OF, sort: "name" });
    expect(byName.customers.map((c) => c.customerName)).toEqual(["Alpha Builders", "Zed Electric"]);
  });

  it("builds a customer statement with open invoices, finance charges and payments in the chosen period", async () => {
    const s = await buildStatement(A, { ...org.toObject(), financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10 }, x, { from: date("2026-12-01"), to: date("2026-12-16"), asOf: AS_OF });
    expect(s).not.toBeNull();
    expect(s!.rows.map((r) => r.number)).toEqual(["INV-B", "INV-A"]);
    expect(s!.openBalance).toBe(180000);
    expect(s!.financeChargeTotal).toBe(400);
    expect(s!.totalDue).toBe(180400);
    expect(s!.paymentsTotal).toBe(20000);
    expect(s!.payments[0].invoiceNumber).toBe("INV-B");

    const quiet = await buildStatement(A, { ...org.toObject(), financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10 }, x, { from: date("2026-01-01"), to: date("2026-01-31"), asOf: AS_OF });
    expect(quiet!.payments).toHaveLength(0);
    expect(quiet!.openBalance).toBe(180000);

    const other = await buildStatement(A, { ...org.toObject(), financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10 }, y, { from: date("2026-12-01"), to: date("2026-12-16"), asOf: AS_OF });
    expect(other!.rows.map((r) => r.number)).toEqual(["INV-C"]);
    expect(other!.financeChargeTotal).toBe(850);
    expect(other!.openBalance).toBe(50000);
    expect(other!.totalDue).toBe(50850);
    expect(await buildStatement(A, { ...org.toObject(), financeChargeEnabled: true, financeChargeBps: 150, financeChargeGraceDays: 10 }, "not-an-id", { from: date("2026-12-01"), to: date("2026-12-16"), asOf: AS_OF })).toBeNull();
  });
});
