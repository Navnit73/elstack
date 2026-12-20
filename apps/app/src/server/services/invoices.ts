import { nanoid } from "nanoid";
import { Invoice, Payment } from "@/models/Invoice";
import type { InvoiceStatus, PaymentMethod } from "@/lib/constants";
import { invoicesRepo } from "@/server/repositories/invoices";
import { quotesRepo } from "@/server/repositories/quotes";
import { activityRepo } from "@/server/repositories/activity";
import { NotFoundError, formatQuoteNumber, totalsFor } from "./quotes";
import type { TenantCtx } from "@/server/tenant";

export class InvoiceError extends Error {
  name = "InvoiceError";
}

const DUE_DAYS = 14;

/** Status from the money: paid in full, partly paid, or not yet (sent once emailed). Void is sticky. */
export function invoiceStatus(i: { status?: string | null; total: number; amountPaid: number; sentAt?: Date | null }): InvoiceStatus {
  if (i.status === "void") return "void";
  if (i.total > 0 && i.amountPaid >= i.total) return "paid";
  if (i.amountPaid > 0) return "partially_paid";
  return i.sentAt ? "sent" : "draft";
}

export const balanceOf = (i: { totals?: { total?: number | null } | null; amountPaid?: number | null }) => Math.max(0, (i.totals?.total ?? 0) - (i.amountPaid ?? 0));

/** Invoice exactly what the customer accepted. Creating it twice returns the first one. */
export async function createInvoiceFromQuote(ctx: TenantCtx, quoteId: string) {
  const q = await quotesRepo.get(ctx, quoteId);
  if (!q) throw new NotFoundError();
  const existing = await invoicesRepo.forQuote(ctx, quoteId);
  if (existing) return existing;
  if (!["accepted", "invoiced", "paid"].includes(q.status)) throw new InvoiceError("Only an accepted quote can be invoiced.");

  // Unticked add-ons were never agreed to; ticked ones become ordinary lines.
  const sections = (JSON.parse(JSON.stringify(q.sections)) as typeof q.sections)
    .map((s) => ({ ...s, _id: undefined, items: s.items.filter((i) => !i.optional || i.selected).map((i) => ({ ...i, _id: undefined, optional: false, selected: false })) }))
    .filter((s) => s.items.length > 0);
  const totals = totalsFor({ sections: sections as never, taxRateBps: q.taxRateBps ?? 0, discount: q.discount as never, deposit: null as never });

  const year = new Date().getFullYear();
  const seq = await quotesRepo.nextSeq(ctx, `invoice-${year}`);
  try {
    const inv = await Invoice.create({
      organizationId: ctx.orgId, number: formatQuoteNumber("INV-{YYYY}-{0001}", seq), quoteId: q._id, customerId: q.customerId, title: q.title,
      sections, taxRateBps: q.taxRateBps ?? 0, discount: q.discount, totals, amountPaid: 0, terms: q.terms,
      dueDate: new Date(Date.now() + DUE_DAYS * 86_400_000), publicToken: nanoid(24),
    });
    await quotesRepo.update(ctx, quoteId, { $set: { status: "invoiced" } });
    await activityRepo.log(ctx, { entity: "quote", entityId: q._id, action: "invoiced", meta: { invoice: inv.number } });
    return inv.toObject();
  } catch (e) {
    // a parallel request created it first (unique per quote): hand that one back
    if ((e as { code?: number }).code === 11000) {
      const won = await invoicesRepo.forQuote(ctx, quoteId);
      if (won) return won;
    }
    throw e;
  }
}

type PaymentInput = { amount: number; method: PaymentMethod; paidAt?: Date; note?: string };

/** Records money received outside the app. Can't exceed what's still owed. */
export async function recordPayment(ctx: TenantCtx, invoiceId: string, p: PaymentInput) {
  const inv = await invoicesRepo.get(ctx, invoiceId);
  if (!inv) throw new NotFoundError("Invoice");
  if (inv.status === "void") throw new InvoiceError("This invoice is void.");
  if (!Number.isInteger(p.amount) || p.amount <= 0) throw new InvoiceError("Enter an amount above zero.");
  if (p.amount > balanceOf(inv)) throw new InvoiceError("That's more than the balance due.");

  const amountPaid = (inv.amountPaid ?? 0) + p.amount;
  const status = invoiceStatus({ total: inv.totals?.total ?? 0, amountPaid, sentAt: inv.sentAt });
  // Only applies if nobody else changed amountPaid since we read it (no double counting).
  const updated = await invoicesRepo.updateWhere(ctx, invoiceId, { amountPaid: inv.amountPaid ?? 0, status: { $ne: "void" } },
    { $set: { amountPaid, status, paidAt: status === "paid" ? new Date() : undefined } });
  if (!updated) throw new InvoiceError("This invoice just changed. Reload and try again.");

  const payment = await Payment.create({ organizationId: ctx.orgId, invoiceId: inv._id, quoteId: inv.quoteId, amount: p.amount, method: p.method, paidAt: p.paidAt ?? new Date(), note: p.note, recordedBy: ctx.userId });
  if (inv.quoteId) await quotesRepo.update(ctx, String(inv.quoteId), { $set: { status: status === "paid" ? "paid" : "invoiced" } });
  await activityRepo.log(ctx, { entity: "invoice", entityId: inv._id, action: "payment_recorded", meta: { amount: p.amount, method: p.method } });
  return { invoice: updated, payment };
}

/** Undo a payment recorded by mistake. */
export async function deletePayment(ctx: TenantCtx, paymentId: string) {
  const pay = await invoicesRepo.getPayment(ctx, paymentId);
  if (!pay) throw new NotFoundError("Payment");
  const inv = await invoicesRepo.get(ctx, String(pay.invoiceId));
  if (!inv) throw new NotFoundError("Invoice");
  const amountPaid = Math.max(0, (inv.amountPaid ?? 0) - (pay.amount ?? 0));
  const status = invoiceStatus({ status: inv.status, total: inv.totals?.total ?? 0, amountPaid, sentAt: inv.sentAt });
  const updated = await invoicesRepo.updateWhere(ctx, String(inv._id), { amountPaid: inv.amountPaid ?? 0 }, { $set: { amountPaid, status }, $unset: { paidAt: 1 } });
  if (!updated) throw new InvoiceError("This invoice just changed. Reload and try again.");
  await Payment.deleteOne({ _id: pay._id, organizationId: pay.organizationId });
  if (inv.quoteId && status !== "void") await quotesRepo.update(ctx, String(inv.quoteId), { $set: { status: "invoiced" } });
  await activityRepo.log(ctx, { entity: "invoice", entityId: inv._id, action: "payment_removed", meta: { amount: pay.amount } });
  return updated;
}

export async function markInvoiceSent(ctx: TenantCtx, invoiceId: string) {
  const inv = await invoicesRepo.get(ctx, invoiceId);
  if (!inv) throw new NotFoundError("Invoice");
  if (inv.status === "void") throw new InvoiceError("This invoice is void.");
  const sentAt = new Date();
  const updated = await invoicesRepo.updateWhere(ctx, invoiceId, {}, { $set: { sentAt, status: invoiceStatus({ total: inv.totals?.total ?? 0, amountPaid: inv.amountPaid ?? 0, sentAt }) } });
  await activityRepo.log(ctx, { entity: "invoice", entityId: inv._id, action: "sent" });
  return updated;
}

/** Cancel an invoice that has no payments; the quote goes back to accepted so it can be invoiced again. */
export async function voidInvoice(ctx: TenantCtx, invoiceId: string) {
  const inv = await invoicesRepo.get(ctx, invoiceId);
  if (!inv) throw new NotFoundError("Invoice");
  if ((inv.amountPaid ?? 0) > 0) throw new InvoiceError("Remove its payments before voiding this invoice.");
  const updated = await invoicesRepo.updateWhere(ctx, invoiceId, { amountPaid: 0 }, { $set: { status: "void", voidedQuoteId: inv.quoteId }, $unset: { quoteId: 1 } });
  if (!updated) throw new InvoiceError("This invoice just changed. Reload and try again.");
  if (inv.quoteId) await quotesRepo.update(ctx, String(inv.quoteId), { $set: { status: "accepted" } });
  await activityRepo.log(ctx, { entity: "invoice", entityId: inv._id, action: "voided" });
  return updated;
}
