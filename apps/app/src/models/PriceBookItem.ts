import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { TRADES, UNITS, minor, orgRef } from "./shared";

const PriceBookItemSchema = new Schema(
  {
    organizationId: orgRef,
    name: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, maxlength: 2000 },
    unit: { type: String, enum: UNITS, default: "ea" },
    unitCost: minor,
    unitPrice: minor,
    markupBps: { type: Number, default: 0 },
    taxable: { type: Boolean, default: true },
    category: { type: String, trim: true },
    trade: { type: String, enum: TRADES },
    sku: String,
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
PriceBookItemSchema.index({ organizationId: 1, active: 1, name: 1 });
PriceBookItemSchema.index({ organizationId: 1, name: "text", category: "text", sku: "text" });

export type PriceBookItemDoc = InferSchemaType<typeof PriceBookItemSchema>;
export const PriceBookItem: Model<PriceBookItemDoc> = models.PriceBookItem ?? model("PriceBookItem", PriceBookItemSchema);
