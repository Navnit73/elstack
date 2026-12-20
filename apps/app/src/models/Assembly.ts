import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { TRADES, UNITS, minor, orgRef } from "./shared";

const AssemblyItemSchema = new Schema(
  {
    priceBookItemId: { type: Schema.Types.ObjectId, ref: "PriceBookItem" },
    description: { type: String, required: true },
    qty: { type: Number, default: 1 },
    qtyFormula: String, // e.g. "length*width"; evaluated with the assembly's variables
    unit: { type: String, enum: UNITS, default: "ea" },
    unitCost: minor,
    unitPrice: minor,
    taxable: { type: Boolean, default: true },
  },
  { _id: false },
);

const AssemblySchema = new Schema(
  {
    organizationId: orgRef,
    name: { type: String, required: true, trim: true },
    trade: { type: String, enum: TRADES },
    variables: [{ _id: false, key: String, label: String, defaultValue: Number }],
    items: [AssemblyItemSchema],
  },
  { timestamps: true },
);
AssemblySchema.index({ organizationId: 1, name: 1 });

export type AssemblyDoc = InferSchemaType<typeof AssemblySchema>;
export const Assembly: Model<AssemblyDoc> = models.Assembly ?? model("Assembly", AssemblySchema);
