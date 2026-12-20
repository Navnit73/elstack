import { Invoice, Payment } from "@/models/Invoice";
// populate("customerId") needs the Customer model registered
import "@/models/Customer";
import type { InvoiceStatus } from "@/lib/constants";
import type { TenantCtx } from "@/server/tenant";
import { PAGE_SIZE, escapeRegex, isId, pageOf, scoped } from "./base";

export const invoicesRepo = {
  async list(ctx: TenantCtx, opts: { status?: InvoiceStatus; q?: string; page?: number } = {}) {
    const page = pageOf(opts.page);
    const f: Record<string, unknown> = {};
    if (opts.status) f.status = opts.status;
    if (opts.q) f.$or = [{ title: { $regex: escapeRegex(opts.q), $options: "i" } }, { number: { $regex: escapeRegex(opts.q), $options: "i" } }];
    const filter = scoped(ctx, f);
    const [items, total] = await Promise.all([
      Invoice.find(filter).select("number title status totals amountPaid customerId dueDate updatedAt").sort({ updatedAt: -1 })
        .skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).populate("customerId", "name").lean(),
      Invoice.countDocuments(filter),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  },
  get: (ctx: TenantCtx, id: string) => (isId(id) ? Invoice.findOne(scoped(ctx, { _id: id })).lean() : null),
  /** Sent invoices that can still carry a balance, oldest due first. Draft invoices are not owed yet. */
  open: (ctx: TenantCtx, customerId?: string) => Invoice.find(scoped(ctx, {
    status: { $in: ["sent", "partially_paid"] as InvoiceStatus[] }, ...(customerId ? { customerId } : {}),
  })).select("number title status totals amountPaid dueDate sentAt createdAt customerId").sort({ dueDate: 1 }).populate("customerId", "name").lean(),
  /** All invoices for one customer, for statements. */
  forCustomer: (ctx: TenantCtx, customerId: string) => isId(customerId)
    ? Invoice.find(scoped(ctx, { customerId })).select("number title status totals amountPaid dueDate sentAt createdAt").sort({ dueDate: 1 }).lean()
    : [],
  /** Payments on a customer's invoices within a date range, for statements. */
  paymentsInRange: (ctx: TenantCtx, invoiceIds: string[], from: Date, to: Date) => Payment.find(scoped(ctx, {
    invoiceId: { $in: invoiceIds }, paidAt: { $gte: from, $lte: to },
  })).sort({ paidAt: 1, createdAt: 1 }).lean(),
  forQuote: (ctx: TenantCtx, quoteId: string) => (isId(quoteId) ? Invoice.findOne(scoped(ctx, { quoteId })).lean() : null),
  /** Update only if the invoice still matches `extra` (e.g. the amountPaid we read). Null when it doesn't. */
  updateWhere: (ctx: TenantCtx, id: string, extra: Record<string, unknown>, update: Record<string, unknown>) =>
    isId(id) ? Invoice.findOneAndUpdate(scoped(ctx, { _id: id, ...extra }), update, { returnDocument: "after", runValidators: true }).lean() : null,
  payments: (ctx: TenantCtx, invoiceId: string) => (isId(invoiceId) ? Payment.find(scoped(ctx, { invoiceId })).sort({ paidAt: 1, createdAt: 1 }).lean() : []),
  getPayment: (ctx: TenantCtx, id: string) => (isId(id) ? Payment.findOne(scoped(ctx, { _id: id })).lean() : null),
};
