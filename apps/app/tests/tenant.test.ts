import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { startDb, stopDb, onTeamPlan } from "./setup-db";
import { User } from "@/models/User";
import { Quote } from "@/models/Quote";
import { createOrganization } from "@/server/services/onboarding";
import { createQuote, saveQuote, duplicateQuote, markSent, recordView, decide, formatQuoteNumber } from "@/server/services/quotes";
import { customersRepo } from "@/server/repositories/customers";
import { priceBookRepo } from "@/server/repositories/priceBook";
import { quotesRepo } from "@/server/repositories/quotes";
import type { QuoteSaveInput } from "@/lib/validators";
import { createInvoiceFromQuote, recordPayment, deletePayment, voidInvoice } from "@/server/services/invoices";
import { invoicesRepo } from "@/server/repositories/invoices";
import { createInvite, listTeam, revokeInvite } from "@/server/services/team";
import { Invite } from "@/models/Invite";

let A: { orgId: string; userId: string }, B: { orgId: string; userId: string };
let orgA: Awaited<ReturnType<typeof createOrganization>>;

beforeAll(async () => {
  await startDb();
  const [ua, ub] = await User.create([{ email: "a@example.com" }, { email: "b@example.com" }]);
  orgA = await createOrganization(String(ua._id), { businessName: "Alpha Electric", trades: ["electrical"], currency: "USD", taxRateBps: 825 });
  const orgB = await createOrganization(String(ub._id), { businessName: "Beta Roofing", trades: ["roofing"], currency: "USD", taxRateBps: 0 });
  await onTeamPlan(orgA._id);
  await onTeamPlan(orgB._id);
  A = { orgId: String(orgA._id), userId: String(ua._id) };
  B = { orgId: String(orgB._id), userId: String(ub._id) };
});
afterAll(stopDb);

const input = (q: { sections: unknown }, over: Partial<QuoteSaveInput> = {}): QuoteSaveInput => ({
  title: "Panel upgrade", sections: JSON.parse(JSON.stringify(q.sections)), discount: { type: "percent", value: 0 }, deposit: { type: "percent", value: 2500 },
  taxRateBps: 825, layout: "classic", ...over,
});
const line = (description: string, qty: number, unitPrice: number) => ({ description, qty, unit: "ea" as const, unitCost: Math.round(unitPrice / 2), unitPrice, markupBps: 10000, taxable: true, optional: false, selected: false, photoUrls: [] });

describe("onboarding", () => {
  it("loads the trade pack into the right org only", async () => {
    const a = await priceBookRepo.list(A, { limit: 100 });
    const b = await priceBookRepo.list(B, { limit: 100 });
    expect(a.total).toBeGreaterThan(5);
    expect(a.items.every((i) => i.trade === "electrical")).toBe(true);
    expect(b.items.every((i) => i.trade === "roofing")).toBe(true);
  });
});

describe("tenant isolation", () => {
  it("keeps team invites inside their own org", async () => {
    const { invite } = await createInvite({ ...A, role: "owner" }, "new-hire@example.com", "estimator");
    expect((await listTeam(B)).invites).toHaveLength(0);
    await revokeInvite({ ...B, role: "owner" }, String(invite._id));
    expect((await Invite.findById(invite._id).lean())!.revokedAt).toBeUndefined();
  });

  it("keeps invoices and payments inside their own org", async () => {
    const q = await createQuote(A, orgA.toObject());
    await saveQuote(A, String(q._id), input(q, { sections: [{ title: "Panel", items: [line("200A panel", 1, 250000)] }] }));
    await markSent(A, String(q._id), {});
    await decide(q.publicToken, { decision: "accept", name: "Pat", selectedOptionalIds: [] }, {});
    const inv = await createInvoiceFromQuote(A, String(q._id));
    const { payment } = await recordPayment(A, String(inv._id), { amount: 500, method: "cash" });
    expect(await invoicesRepo.get(B, String(inv._id))).toBeNull();
    expect((await invoicesRepo.list(B)).total).toBe(0);
    expect(await invoicesRepo.payments(B, String(inv._id))).toHaveLength(0);
    await expect(createInvoiceFromQuote(B, String(q._id))).rejects.toThrow(/not found/);
    await expect(recordPayment(B, String(inv._id), { amount: 100, method: "cash" })).rejects.toThrow(/not found/);
    await expect(deletePayment(B, String(payment._id))).rejects.toThrow(/not found/);
    await expect(voidInvoice(B, String(inv._id))).rejects.toThrow(/not found/);
  });

  it("never returns or changes another org's records by id", async () => {
    const cust = await customersRepo.create(A, { name: "Jane Hartley" });
    const quote = await createQuote(A, orgA.toObject());
    const id = String(quote._id);

    expect(await customersRepo.get(B, String(cust._id))).toBeNull();
    expect(await quotesRepo.get(B, id)).toBeNull();
    expect(await quotesRepo.update(B, id, { $set: { title: "hacked" } })).toBeNull();
    expect((await quotesRepo.remove(B, id))?.deletedCount).toBe(0);
    expect((await customersRepo.list(B, { q: "Jane" })).total).toBe(0);
    await expect(saveQuote(B, id, input(quote))).rejects.toThrow(/not found/);
    expect((await quotesRepo.get(A, id))?.title).not.toBe("hacked");
  });

  it("rejects attaching another org's customer to a quote", async () => {
    const foreign = await customersRepo.create(B, { name: "Other" });
    const q = await createQuote(A, orgA.toObject());
    await expect(saveQuote(A, String(q._id), input(q, { customerId: String(foreign._id) }))).rejects.toThrow(/Customer not found/);
    const q2 = await createQuote(A, orgA.toObject(), { customerId: String(foreign._id) });
    expect(q2.customerId).toBeUndefined();
  });

  it("ignores malformed ids instead of throwing", async () => {
    expect(await quotesRepo.get(A, "not-an-id")).toBeNull();
    expect(await quotesRepo.get(A, String(new Types.ObjectId()))).toBeNull();
  });
});

describe("quotes", () => {
  it("numbers quotes per org and per year", async () => {
    expect(formatQuoteNumber("Q-{YYYY}-{0001}", 42, new Date("2026-03-01"))).toBe("Q-2026-0042");
    expect(formatQuoteNumber("EST-{001}", 7)).toBe("EST-007");
    const b1 = await createQuote(B, { subscription: { plan: "pro", status: "active" } } as never);
    expect(b1.number).toMatch(/^Q-\d{4}-0001$/);
  });

  it("stores the same totals the shared function computes", async () => {
    const q = await createQuote(B, { subscription: { plan: "pro", status: "active" }, defaultTaxRateBps: 0 } as never);
    const saved = await saveQuote(B, String(q._id), input(q, { sections: [{ title: "A", items: [line("Shingles", 2.5, 32000), line("Labor", 10, 6500)] }] }));
    expect(saved?.totals).toMatchObject({ subtotal: 145000, tax: 11963, total: 156963, deposit: 39241 });
  });

  it("caps the free plan at 10 quotes a month", async () => {
    const u = await User.create({ email: "c@example.com" });
    const org = await createOrganization(String(u._id), { businessName: "Free Co", trades: ["painting"], currency: "USD", taxRateBps: 0 });
    const ctx = { orgId: String(org._id) };
    for (let i = 0; i < 10; i++) await createQuote(ctx, org.toObject());
    await expect(createQuote(ctx, org.toObject())).rejects.toThrow(/more than 10 quotes a month/);
    expect(await quotesRepo.countSince(ctx, new Date(0))).toBe(10);
  });

  it("duplicates a quote with a new number and token", async () => {
    const q = await createQuote(B, { subscription: { plan: "pro", status: "active" } } as never);
    await saveQuote(B, String(q._id), input(q, { sections: [{ title: "A", items: [line("Ridge vent", 40, 900)] }] }));
    const copy = await duplicateQuote(B, { subscription: { plan: "pro", status: "active" } } as never, String(q._id));
    expect(copy?.number).not.toBe(q.number);
    expect(copy?.publicToken).not.toBe(q.publicToken);
    expect(copy?.sections[0].items[0].description).toBe("Ridge vent");
  });

  it("tracks views, accepts, and clears the signature when the scope changes", async () => {
    const q = await createQuote(B, { subscription: { plan: "pro", status: "active" } } as never);
    const id = String(q._id);
    await saveQuote(B, id, input(q, { sections: [{ title: "A", items: [line("Tear-off", 20, 15000)] }] }));
    await markSent(B, id, {});
    await recordView(q.publicToken, { ip: "1.2.3.4", ua: "test" }, true); // contractor preview: ignored
    expect((await quotesRepo.get(B, id))?.status).toBe("sent");
    await recordView(q.publicToken, { ip: "1.2.3.4", ua: "test" }, false);
    expect((await quotesRepo.get(B, id))?.status).toBe("viewed");

    await decide(q.publicToken, { decision: "accept", name: "Pat Customer", selectedOptionalIds: [] }, { ip: "1.2.3.4", ua: "test" });
    const accepted = await quotesRepo.get(B, id);
    expect(accepted?.status).toBe("accepted");
    expect(accepted?.signature?.ip).toBe("1.2.3.4");
    await expect(decide(q.publicToken, { decision: "decline", selectedOptionalIds: [] }, {})).rejects.toThrow(/no longer/);

    const fresh = await Quote.findById(id).lean();
    await saveQuote(B, id, input(fresh!, { sections: [{ title: "A", items: [line("Tear-off", 25, 15000)] }] }));
    const edited = await quotesRepo.get(B, id);
    expect(edited?.signature).toBeUndefined();
    expect(edited?.status).toBe("sent");
    expect((await Quote.findById(id).lean())?.versions).toHaveLength(1);
  });
});

describe("totals agree everywhere", () => {
  it("builder snapshot, public page calc and PDF data are identical", async () => {
    const { buildPdfData, renderQuotePdf } = await import("@/lib/pdf/build");
    const { computeTotals } = await import("@/lib/money/totals");
    const org = { name: "Beta", currency: "USD", locale: "en-US", subscription: { plan: "pro", status: "active" } };
    const q = await createQuote(B, { subscription: { plan: "pro", status: "active" } } as never);
    const id = String(q._id);
    await saveQuote(B, id, input(q, {
      taxRateBps: 725, discount: { type: "percent", value: 500 }, deposit: { type: "percent", value: 3000 },
      sections: [{ title: "A", items: [line("Shingles", 31.37, 3299), { ...line("Labor", 7.5, 6500), taxable: false }, { ...line("Gutter guard", 1, 45000), optional: true }] }],
    }));
    const saved = (await quotesRepo.get(B, id))!;
    // what the public page computes in the browser
    const publicCalc = computeTotals({ sections: saved.sections.map((s) => ({ items: s.items.map((i) => ({ ...i, unitCost: 0 })) })), taxRateBps: saved.taxRateBps!, discount: saved.discount as never, deposit: saved.deposit as never });
    const pdf = buildPdfData(saved, org, null);
    expect(pdf.totals.total).toBe(saved.totals!.total);
    expect(pdf.totals.tax).toBe(saved.totals!.tax);
    expect(publicCalc.total).toBe(saved.totals!.total);
    expect(publicCalc.deposit).toBe(saved.totals!.deposit);
    const buf = await renderQuotePdf(saved, org, null);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  });
});

describe("saveQuote clearing fields", () => {
  it("removes intro and customer when the builder clears them", async () => {
    const cust = await customersRepo.create(A, { name: "Clear Me" });
    const q = await createQuote(A, orgA.toObject());
    const id = String(q._id);
    await saveQuote(A, id, input(q, { intro: "Hello", customerId: String(cust._id) }));
    const cleared = await saveQuote(A, id, input(q, { intro: undefined, customerId: null }));
    expect(cleared?.intro).toBeUndefined();
    expect(cleared?.customerId).toBeUndefined();
  });
});

describe("concurrent edits", () => {
  it("rejects a save based on a stale revision instead of overwriting", async () => {
    const { ConflictError } = await import("@/server/services/quotes");
    const q = await createQuote(B, { subscription: { plan: "pro", status: "active" } } as never);
    const id = String(q._id);
    const base = (await quotesRepo.get(B, id))!.editRev!;
    const laptop = await saveQuote(B, id, input(q, { title: "Edited on laptop" }), base);
    expect(laptop.editRev).toBe(base + 1);
    await expect(saveQuote(B, id, input(q, { title: "Stale phone tab" }), base)).rejects.toBeInstanceOf(ConflictError);
    expect((await quotesRepo.get(B, id))!.title).toBe("Edited on laptop");
    // customer activity (views, accept) must not cause false conflicts
    await markSent(B, id, {});
    await recordView(q.publicToken, {}, false);
    await expect(saveQuote(B, id, input(q, { title: "Next edit" }), laptop.editRev)).resolves.toBeTruthy();
  });
});
