import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { createOrganization } from "@/server/services/onboarding";
import { createQuote, saveQuote, markSent, decide, QuoteClosedError } from "@/server/services/quotes";
import { createInvoiceFromQuote, recordPayment, deletePayment, voidInvoice, markInvoiceSent, invoiceStatus, InvoiceError } from "@/server/services/invoices";
import { quotesRepo } from "@/server/repositories/quotes";
import { invoicesRepo } from "@/server/repositories/invoices";

let A: { orgId: string; userId: string };
let org: Awaited<ReturnType<typeof createOrganization>>;

beforeAll(async () => {
  await startDb();
  const ua = await User.create({ email: "inv-a@example.com" });
  org = await createOrganization(String(ua._id), { businessName: "Invoice Co", trades: ["plumbing"], currency: "USD", taxRateBps: 0 });
  A = { orgId: String(org._id), userId: String(ua._id) };
});
afterAll(stopDb);

const id = () => new Types.ObjectId().toString();
const line = (description: string, unitPrice: number, optional = false) => ({ _id: id(), description, qty: 1, unit: "ea" as const, unitCost: 0, unitPrice, markupBps: 0, taxable: true, optional, selected: false, photoUrls: [] });

/** Accepted quote: $1,000 water heater + $200 ticked add-on, $50 unticked add-on, 10% tax -> $1,320. */
async function acceptedQuote() {
  const q = await createQuote(A, org.toObject());
  const ticked = line("Expansion tank", 20000, true), unticked = line("Drain pan", 5000, true);
  await saveQuote(A, String(q._id), {
    title: "Water heater", sections: [{ _id: id(), title: "Install", items: [line("50 gal water heater", 100000), ticked, unticked] }],
    discount: { type: "percent", value: 0 }, deposit: { type: "percent", value: 2500 }, taxRateBps: 1000, layout: "classic",
  });
  await markSent(A, String(q._id), {});
  await decide(q.publicToken, { decision: "accept", name: "Pat", selectedOptionalIds: [ticked._id], signature: "data:image/png;base64,AAAA" }, {});
  return q;
}

describe("invoices", () => {
  it("invoices exactly what was accepted, once per quote", async () => {
    const q = await acceptedQuote();
    const inv = await createInvoiceFromQuote(A, String(q._id));
    expect(inv.number).toMatch(/^INV-\d{4}-0001$/);
    expect(inv.sections[0].items.map((i) => i.description)).toEqual(["50 gal water heater", "Expansion tank"]);
    expect(inv.totals!.total).toBe(132000);
    expect(inv.totals!.total).toBe((await quotesRepo.get(A, String(q._id)))!.totals!.total); // same number the customer accepted
    expect((await quotesRepo.get(A, String(q._id)))!.status).toBe("invoiced");

    const again = await createInvoiceFromQuote(A, String(q._id));
    expect(String(again._id)).toBe(String(inv._id));
    const second = await createInvoiceFromQuote(A, String((await acceptedQuote())._id));
    expect(second.number).toMatch(/-0002$/);
  });

  it("refuses to invoice a quote that wasn't accepted", async () => {
    const q = await createQuote(A, org.toObject());
    await expect(createInvoiceFromQuote(A, String(q._id))).rejects.toBeInstanceOf(InvoiceError);
  });

  it("tracks payments to paid, and never more than the balance", async () => {
    const q = await acceptedQuote();
    const inv = await createInvoiceFromQuote(A, String(q._id));
    const iid = String(inv._id);
    await markInvoiceSent(A, iid);

    const dep = await recordPayment(A, iid, { amount: 33000, method: "check", note: "Deposit" });
    expect(dep.invoice!.status).toBe("partially_paid");
    await expect(recordPayment(A, iid, { amount: 100000, method: "cash" })).rejects.toThrow(/more than the balance/);
    await expect(recordPayment(A, iid, { amount: 0, method: "cash" })).rejects.toBeInstanceOf(InvoiceError);

    const rest = await recordPayment(A, iid, { amount: 99000, method: "ach" });
    expect(rest.invoice!.status).toBe("paid");
    expect(rest.invoice!.amountPaid).toBe(132000);
    expect((await quotesRepo.get(A, String(q._id)))!.status).toBe("paid");

    const undone = await deletePayment(A, String(rest.payment._id));
    expect(undone!.status).toBe("partially_paid");
    expect(undone!.amountPaid).toBe(33000);
    expect((await quotesRepo.get(A, String(q._id)))!.status).toBe("invoiced");
  });

  it("voids only unpaid invoices, freeing the quote to be invoiced again", async () => {
    const q = await acceptedQuote();
    const inv = await createInvoiceFromQuote(A, String(q._id));
    await recordPayment(A, String(inv._id), { amount: 1000, method: "cash" });
    await expect(voidInvoice(A, String(inv._id))).rejects.toThrow(/Remove its payments/);

    const pays = await invoicesRepo.payments(A, String(inv._id));
    await deletePayment(A, String(pays[0]._id));
    const voided = await voidInvoice(A, String(inv._id));
    expect(voided!.status).toBe("void");
    expect((await quotesRepo.get(A, String(q._id)))!.status).toBe("accepted");
    const fresh = await createInvoiceFromQuote(A, String(q._id));
    expect(String(fresh._id)).not.toBe(String(inv._id));
  });

  it("derives status from the money", () => {
    expect(invoiceStatus({ total: 100, amountPaid: 0 })).toBe("draft");
    expect(invoiceStatus({ total: 100, amountPaid: 0, sentAt: new Date() })).toBe("sent");
    expect(invoiceStatus({ total: 100, amountPaid: 40 })).toBe("partially_paid");
    expect(invoiceStatus({ total: 100, amountPaid: 100 })).toBe("paid");
    expect(invoiceStatus({ status: "void", total: 100, amountPaid: 0 })).toBe("void");
  });

  it("locks the price and scope of an invoiced quote, but not its notes", async () => {
    const q = await acceptedQuote();
    await createInvoiceFromQuote(A, String(q._id));
    const cur = (await quotesRepo.get(A, String(q._id)))!;
    const same = {
      title: "Water heater (renamed)", sections: JSON.parse(JSON.stringify(cur.sections)), discount: { type: "percent" as const, value: 0 },
      deposit: { type: "percent" as const, value: 2500 }, taxRateBps: 1000, layout: "classic" as const, internalNotes: "call before 9",
      intro: cur.intro ?? undefined, terms: cur.terms ?? undefined, exclusions: cur.exclusions ?? undefined, warranty: cur.warranty ?? undefined,
    };
    expect((await saveQuote(A, String(q._id), same))!.status).toBe("invoiced");
    const changed = { ...same, sections: [{ ...same.sections[0], items: [{ ...same.sections[0].items[0], unitPrice: 1 }] }] };
    await expect(saveQuote(A, String(q._id), changed)).rejects.toBeInstanceOf(QuoteClosedError);
  });
});
