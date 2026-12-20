import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { AddressSchema, orgRef } from "./shared";

const CustomerSchema = new Schema(
  {
    organizationId: orgRef,
    name: { type: String, required: true, trim: true, maxlength: 160 },
    email: { type: String, lowercase: true, trim: true },
    phone: String,
    company: String,
    addresses: [AddressSchema],
    notes: { type: String, maxlength: 5000 },
    tags: [String],
  },
  { timestamps: true },
);
CustomerSchema.index({ organizationId: 1, name: 1 });
CustomerSchema.index({ organizationId: 1, name: "text", email: "text", company: "text" });

export type CustomerDoc = InferSchemaType<typeof CustomerSchema>;
export const Customer: Model<CustomerDoc> = models.Customer ?? model("Customer", CustomerSchema);
