import { Schema } from "mongoose";

export { UNITS, TRADES, ROLES, QUOTE_STATUSES, type Unit, type Trade, type Role, type QuoteStatus } from "@/lib/constants";

/** Tenant key: required, indexed, never taken from the client. */
export const orgRef = { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true } as const;

export const AddressSchema = new Schema(
  { label: String, line1: String, line2: String, city: String, region: String, postalCode: String, country: String },
  { _id: false },
);

/** Money is integer minor units; reject floats at the schema level too. */
export const minor = { type: Number, default: 0, validate: { validator: Number.isInteger, message: "money must be integer minor units" } };
