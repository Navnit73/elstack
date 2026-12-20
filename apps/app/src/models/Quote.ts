import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { AddressSchema, QUOTE_STATUSES, UNITS, minor, orgRef } from "./shared";

export const LineItemSchema = new Schema({
  description: { type: String, required: true, maxlength: 500 },
  qty: { type: Number, default: 1 },
  qtyFormula: String, // what the user typed, e.g. "12*10"
  unit: { type: String, enum: UNITS, default: "ea" },
  unitCost: minor,
  unitPrice: minor,
  markupBps: { type: Number, default: 0 },
  taxable: { type: Boolean, default: true },
  optional: { type: Boolean, default: false },
  selected: { type: Boolean, default: false }, // optional line chosen by the customer
  notes: { type: String, maxlength: 2000 }, // customer-facing line note
  photoUrls: [String],
  priceBookItemId: { type: Schema.Types.ObjectId, ref: "PriceBookItem" },
});

export const SectionSchema = new Schema({
  title: { type: String, default: "Scope of work", maxlength: 200 },
  items: [LineItemSchema],
});

export const TotalsSchema = new Schema(
  { subtotal: minor, discount: minor, taxableBase: minor, tax: minor, total: minor, cost: minor, margin: minor, marginBps: Number, deposit: minor, optionalTotal: minor },
  { _id: false },
);

const SignatureSchema = new Schema({ name: String, imageUrl: String, ip: String, ua: String, at: Date }, { _id: false });

// Internal estimate assumptions shown in the Bid summary window. Never printed for the customer.
export const BidSettingsSchema = new Schema(
  {
    overheadBps: { type: Number, default: 1500, min: 0, max: 10000 },
    lostTimeBps: { type: Number, default: 500, min: 0, max: 10000 },
    targetMarginBps: { type: Number, default: 2500, min: 0, max: 9500 },
  },
  { _id: false },
);

const QuoteSchema = new Schema(
  {
    organizationId: orgRef,
    number: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    jobAddress: AddressSchema,
    title: { type: String, default: "New quote", maxlength: 200 },
    status: { type: String, enum: QUOTE_STATUSES, default: "draft" },
    sections: [SectionSchema],
    // Good/better/best variants (Phase 2); each option is a full set of sections.
    options: [{ name: String, sections: [SectionSchema], totals: TotalsSchema }],
    selectedOptionId: Schema.Types.ObjectId,
    discount: { type: { type: String, enum: ["percent", "fixed"], default: "percent" }, value: { type: Number, default: 0 } },
    taxRateBps: { type: Number, default: 0 },
    deposit: { type: { type: String, enum: ["percent", "fixed"], default: "percent" }, value: { type: Number, default: 0 } },
    paymentSchedule: [{ _id: false, label: String, percentBps: Number }],
    validUntil: Date,
    intro: { type: String, maxlength: 5000 },
    terms: { type: String, maxlength: 10000 },
    exclusions: { type: String, maxlength: 5000 },
    warranty: { type: String, maxlength: 5000 },
    customerNotes: { type: String, maxlength: 5000 },
    internalNotes: { type: String, maxlength: 5000 },
    bidSettings: { type: BidSettingsSchema, default: () => ({}) },
    attachments: [{ _id: false, url: String, name: String }],
    layout: { type: String, enum: ["classic", "modern", "compact"], default: "classic" },
    publicToken: { type: String, required: true, unique: true },
    totals: { type: TotalsSchema, default: () => ({}) },
    sentAt: Date,
    viewedAt: Date,
    acceptedAt: Date,
    declinedAt: Date,
    declineReason: String,
    signature: SignatureSchema,
    comments: [{ _id: false, from: { type: String, enum: ["customer", "contractor"] }, body: String, at: Date }],
    version: { type: Number, default: 1 },
    // Bumped only by builder saves; stale tabs/devices are rejected instead of overwriting newer edits.
    editRev: { type: Number, default: 0 },
    // Automatic customer reminders sent since the last send (see server/services/jobs.ts).
    followUpsSent: { type: Number, default: 0 },
    lastFollowUpAt: Date,
    // Snapshot of what the customer saw each time it was sent (revision history).
    versions: [{
      _id: false, version: Number, at: Date, sections: [SectionSchema], totals: TotalsSchema,
      options: [{ _id: false, name: String, sections: [SectionSchema], totals: TotalsSchema }],
      // Customer-facing text and money settings are part of the snapshot so a restore is exact.
      taxRateBps: Number,
      discount: { type: { type: String, enum: ["percent", "fixed"] }, value: Number },
      deposit: { type: { type: String, enum: ["percent", "fixed"] }, value: Number },
      intro: String, terms: String, exclusions: String, warranty: String,
    }],
  },
  { timestamps: true },
);
QuoteSchema.index({ organizationId: 1, number: 1 }, { unique: true });
QuoteSchema.index({ organizationId: 1, status: 1, updatedAt: -1 });
// Each index below serves a measured hot query (scripts/bench.mts); without them MongoDB scans and sorts every quote of the org.
QuoteSchema.index({ organizationId: 1, updatedAt: -1 }); // quotes list, no status filter
QuoteSchema.index({ organizationId: 1, customerId: 1, updatedAt: -1 }); // a customer's quotes
QuoteSchema.index({ organizationId: 1, createdAt: -1 }); // Free plan monthly cap
QuoteSchema.index({ organizationId: 1, sentAt: -1 }); // Reports
QuoteSchema.index({ organizationId: 1, acceptedAt: -1 }); // Reports
QuoteSchema.index({ organizationId: 1, declinedAt: -1 }); // Reports
QuoteSchema.index({ status: 1, sentAt: 1 }); // hourly follow-up job, across all orgs
QuoteSchema.index({ status: 1, validUntil: 1 }); // hourly expiry job, across all orgs
QuoteSchema.index({ organizationId: 1, title: "text", number: "text" });

export type QuoteDoc = InferSchemaType<typeof QuoteSchema>;
export const Quote: Model<QuoteDoc> = models.Quote ?? model("Quote", QuoteSchema);
