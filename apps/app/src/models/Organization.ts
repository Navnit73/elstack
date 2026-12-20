import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { AddressSchema, TRADES } from "./shared";

const OrganizationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true },
    trade: [{ type: String, enum: TRADES }],
    logoUrl: String,
    brandColor: { type: String, default: "#2563eb", match: /^#[0-9a-fA-F]{6}$/ },
    pdfLayout: { type: String, enum: ["classic", "modern", "compact"], default: "classic" },
    address: AddressSchema,
    phone: String,
    email: String,
    website: String,
    licenseNumber: String,
    taxId: String,
    currency: { type: String, default: "USD", match: /^[A-Z]{3}$/ },
    locale: { type: String, default: "en-US" },
    timezone: { type: String, default: "America/New_York" },
    defaultTaxRateBps: { type: Number, default: 0, min: 0, max: 10000 },
    defaultMarkupBps: { type: Number, default: 2000, min: 0 },
    defaultDepositBps: { type: Number, default: 2500, min: 0, max: 10000 },
    defaultValidDays: { type: Number, default: 30, min: 1, max: 365 },
    defaultTerms: { type: String, maxlength: 5000 },
    // Optional finance charges shown on customer statements for overdue invoices.
    financeChargeEnabled: { type: Boolean, default: false },
    financeChargeBps: { type: Number, default: 150, min: 0, max: 10000 }, // monthly rate, basis points
    financeChargeGraceDays: { type: Number, default: 10, min: 0, max: 365 },
    financeChargeCaption: { type: String, default: "Finance charge", maxlength: 200 },
    defaultPaymentSchedule: [{ _id: false, label: String, percentBps: Number }],
    quoteNumberFormat: { type: String, default: "Q-{YYYY}-{0001}" },
    followUpsEnabled: { type: Boolean, default: true },
    // Private calendar feed (quote expiry, invoice due dates). The token is the only key, so it can be reset.
    calendarToken: { type: String, index: { unique: true, sparse: true } },
    // Outgoing webhooks (Zapier "Catch Hook" and the like), signed with each hook's secret.
    webhooks: [{
      url: { type: String, required: true, maxlength: 500 },
      secret: { type: String, required: true },
      events: [String],
      active: { type: Boolean, default: true },
      lastStatus: Number, // HTTP status of the last delivery, 0 = network error
      lastError: String,
      lastAt: Date,
    }], // email customers 3 and 7 days after sending if they haven't answered
    subscription: {
      plan: { type: String, enum: ["free", "pro", "team"], default: "free" },
      status: { type: String, enum: ["active", "trialing", "past_due", "on_hold", "paused", "canceled"], default: "active" },
      currentPeriodEnd: Date,
      cancelAtPeriodEnd: Boolean,
      // Dodo Payments ids, written only by the billing webhook
      dodoCustomerId: { type: String, index: { sparse: true } },
      dodoSubscriptionId: { type: String, index: { sparse: true } },
      eventAt: Date, // timestamp of the last webhook applied, so late or replayed events can't roll state back
    },
  },
  { timestamps: true },
);

export type OrganizationDoc = InferSchemaType<typeof OrganizationSchema>;
export const Organization: Model<OrganizationDoc> = models.Organization ?? model("Organization", OrganizationSchema);
