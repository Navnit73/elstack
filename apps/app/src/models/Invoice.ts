// Created from an accepted quote (same line-item structure).
// Customers pay the contractor outside the app; payments are recorded by hand (cash, check, card, transfer).
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { SectionSchema, TotalsSchema } from "./Quote";
import { INVOICE_STATUSES, PAYMENT_METHODS } from "@/lib/constants";
import { minor, orgRef } from "./shared";

const InvoiceSchema = new Schema(
  {
    organizationId: orgRef,
    number: { type: String, required: true },
    quoteId: { type: Schema.Types.ObjectId, ref: "Quote" },
    voidedQuoteId: { type: Schema.Types.ObjectId, ref: "Quote" }, // quoteId moves here on void, freeing the quote to be invoiced again
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    title: { type: String, maxlength: 200 },
    status: { type: String, enum: INVOICE_STATUSES, default: "draft", index: true },
    sections: [SectionSchema],
    taxRateBps: Number,
    discount: { type: { type: String, enum: ["percent", "fixed"], default: "percent" }, value: { type: Number, default: 0 } },
    totals: TotalsSchema,
    amountPaid: { ...minor, default: 0 },
    dueDate: Date,
    terms: { type: String, maxlength: 10000 },
    sentAt: Date,
    paidAt: Date,
    publicToken: { type: String, required: true, unique: true },
  },
  { timestamps: true },
);
InvoiceSchema.index({ organizationId: 1, number: 1 }, { unique: true });
// one invoice per quote
InvoiceSchema.index({ organizationId: 1, quoteId: 1 }, { unique: true, partialFilterExpression: { quoteId: { $exists: true } } });
InvoiceSchema.index({ organizationId: 1, status: 1, updatedAt: -1 });
InvoiceSchema.index({ organizationId: 1, status: 1, dueDate: 1 }); // open-invoice aging
InvoiceSchema.index({ organizationId: 1, updatedAt: -1 }); // invoices list, no status filter

export type InvoiceDoc = InferSchemaType<typeof InvoiceSchema>;
export const Invoice: Model<InvoiceDoc> = models.Invoice ?? model("Invoice", InvoiceSchema);

const PaymentSchema = new Schema(
  {
    organizationId: orgRef,
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", index: true },
    quoteId: { type: Schema.Types.ObjectId, ref: "Quote" },
    amount: minor,
    currency: String,
    method: { type: String, enum: Object.keys(PAYMENT_METHODS), default: "other" },
    paidAt: { type: Date, default: () => new Date() },
    note: { type: String, maxlength: 500 },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);
PaymentSchema.index({ organizationId: 1, paidAt: -1 }); // Reports: collected in a period
export const Payment: Model<InferSchemaType<typeof PaymentSchema>> = models.Payment ?? model("Payment", PaymentSchema);
