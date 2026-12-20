// Shared by client forms and server actions. Money fields are integer minor units.
import { z } from "zod";
import { TRADES, UNITS } from "@/lib/constants";
import { DEVICE_TYPES, WIRING_METHODS } from "@/lib/electrical/takeoff";

const minor = z.number().int().min(-1e12).max(1e12);
const bps = z.number().int().min(0).max(1_000_000);
const text = (max: number) => z.string().trim().max(max);
const optText = (max: number) => z.string().trim().max(max).transform((v) => v || undefined).optional();

export const signupSchema = z.object({
  name: text(120).min(1, "Enter your name"),
  email: z.email("Enter a valid email").transform((v) => v.toLowerCase()),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Enter your password").max(200),
});

export const onboardingSchema = z.object({
  businessName: text(120).min(1, "Enter your business name"),
  trades: z.array(z.enum(TRADES)).min(1, "Pick at least one trade").max(TRADES.length),
  logoUrl: optText(1000),
  currency: z.string().regex(/^[A-Z]{3}$/),
  taxRateBps: bps.max(10000),
  terms: optText(5000),
});

export const addressSchema = z.object({
  line1: optText(200), line2: optText(200), city: optText(100), region: optText(100), postalCode: optText(20), country: optText(60),
});

export const customerSchema = z.object({
  name: text(160).min(1, "Enter a name"),
  email: z.union([z.email("Enter a valid email"), z.literal("")]).transform((v) => v || undefined).optional(),
  phone: optText(40),
  company: optText(160),
  address: addressSchema.optional(),
  notes: optText(5000),
});
export type CustomerInput = z.infer<typeof customerSchema>;

export const priceBookItemSchema = z.object({
  name: text(200).min(1, "Enter a name"),
  description: optText(2000),
  unit: z.enum(UNITS),
  unitCost: minor.min(0),
  unitPrice: minor.min(0),
  markupBps: bps,
  taxable: z.boolean(),
  category: optText(80),
  trade: z.enum(TRADES).optional(),
  sku: optText(80),
  active: z.boolean().default(true),
});
export type PriceBookItemInput = z.infer<typeof priceBookItemSchema>;

export const lineItemSchema = z.object({
  _id: z.string().optional(),
  description: text(500).min(1, "Describe the item"),
  qty: z.number().min(-1e6).max(1e7),
  qtyFormula: optText(200),
  unit: z.enum(UNITS),
  unitCost: minor,
  unitPrice: minor,
  markupBps: z.number().int().min(-10000).max(1_000_000),
  taxable: z.boolean(),
  optional: z.boolean(),
  selected: z.boolean().default(false),
  notes: optText(2000),
  photoUrls: z.array(z.string().max(1000)).max(10).default([]),
  priceBookItemId: z.string().optional(),
});
export type LineItemInput = z.infer<typeof lineItemSchema>;

export const sectionSchema = z.object({
  _id: z.string().optional(),
  title: text(200),
  items: z.array(lineItemSchema).max(300),
});

const adjust = z.object({ type: z.enum(["percent", "fixed"]), value: z.number().int().min(0).max(1e12) });

const bidSettingsSchema = z.object({
  overheadBps: bps.max(10000),
  lostTimeBps: bps.max(10000),
  targetMarginBps: bps.max(9500), // 100% margin cannot be reached; keep the target meaningful
});

export const quoteSaveSchema = z.object({
  title: text(200),
  customerId: z.string().nullable().optional(),
  jobAddress: addressSchema.optional(),
  sections: z.array(sectionSchema).max(50),
  // Good/better/best: 2-4 alternatives that share tax, discount and deposit. Fewer than 2 means no options.
  options: z.array(z.object({ _id: z.string().optional(), name: text(60).min(1, "Name the option"), sections: z.array(sectionSchema).min(1).max(50) })).max(4).optional(),
  discount: adjust,
  deposit: adjust,
  taxRateBps: bps.max(10000),
  validUntil: z.string().nullable().optional(), // ISO date
  intro: optText(5000),
  terms: optText(10000),
  // Legal scope: what the price does not cover, and what happens if it fails.
  exclusions: optText(5000),
  warranty: optText(5000),
  customerNotes: optText(5000),
  internalNotes: optText(5000),
  layout: z.enum(["classic", "modern", "compact"]),
  // Internal bid assumptions. Not customer-facing and never part of the acceptance fingerprint.
  bidSettings: bidSettingsSchema.optional(),
});
export type QuoteSaveInput = z.infer<typeof quoteSaveSchema>;

// Electrical takeoff. Wire sizes are AWG and breaker ratings are amps; both are explicit unions so
// the inferred input keeps the narrow TypeScript types the calculator expects.
export const takeoffRowSchema = z.object({
  id: z.string().min(1).max(64),
  label: text(120),
  deviceType: z.enum(DEVICE_TYPES),
  quantity: z.number().int().min(1).max(5000),
  method: z.enum(WIRING_METHODS),
  wireSize: z.union([z.literal(14), z.literal(12), z.literal(10), z.literal(8), z.literal(6)]),
  amps: z.union([z.literal(15), z.literal(20), z.literal(30), z.literal(40), z.literal(50)]),
  branchFeet: z.number().min(0).max(10000),
  homeRunFeet: z.number().min(0).max(10000),
}).refine((row) => row.deviceType !== "dedicated" || row.quantity === 1, { message: "A dedicated circuit row is one circuit. Add another row for another circuit.", path: ["quantity"] });
export const takeoffInputSchema = z.object({
  rows: z.array(takeoffRowSchema).min(1, "Add at least one circuit").max(30, "Keep the takeoff to 30 circuits or fewer"),
  wastePct: z.number().min(0).max(50).default(10),
});
export const takeoffQuoteSchema = takeoffInputSchema.extend({
  title: optText(200),
  customerId: optText(64),
});
export type TakeoffInputValues = z.infer<typeof takeoffInputSchema>;

/** A reusable starting point: same line shape as a quote, so it can be copied in either direction. */
export const templateSchema = z.object({
  name: text(200).min(1, "Name the template"),
  trade: z.enum(TRADES).optional(),
  layout: z.enum(["classic", "modern", "compact"]).default("classic"),
  intro: optText(5000),
  terms: optText(5000),
  exclusions: optText(5000),
  warranty: optText(5000),
  sections: z.array(sectionSchema).min(1, "Add at least one section").max(20),
});
export type TemplateInput = z.infer<typeof templateSchema>;

const assemblyItemSchema = z.object({
  description: text(500).min(1, "Describe the line"),
  qty: z.number().min(-1e6).max(1e7),
  qtyFormula: optText(200),
  unit: z.enum(UNITS),
  unitCost: minor,
  unitPrice: minor,
  taxable: z.boolean(),
  priceBookItemId: z.string().optional(),
});

/** A bundle of lines plus optional dimension variables used by `qtyFormula` (e.g. "length*width"). */
export const assemblySchema = z.object({
  name: text(200).min(1, "Name the assembly"),
  trade: z.enum(TRADES).optional(),
  variables: z.array(z.object({
    key: text(40).regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, "Use a letter, number or underscore"),
    label: text(80).min(1, "Label the input"),
    defaultValue: z.number().min(-1e9).max(1e9),
  })).max(6).default([]).refine((v) => new Set(v.map((x) => x.key)).size === v.length, "Variable names must be different"),
  items: z.array(assemblyItemSchema).min(1, "Add at least one line").max(100),
});
export type AssemblyInput = z.infer<typeof assemblySchema>;

export const brandingSchema = z.object({
  name: text(120).min(1),
  logoUrl: optText(1000),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color like #2563eb"),
  pdfLayout: z.enum(["classic", "modern", "compact"]),
  phone: optText(40),
  email: z.union([z.email(), z.literal("")]).transform((v) => v || undefined).optional(),
  website: optText(200),
  licenseNumber: optText(80),
  taxId: optText(80),
  address: addressSchema.optional(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  defaultTaxRateBps: bps.max(10000),
  defaultMarkupBps: bps,
  defaultDepositBps: bps.max(10000),
  defaultValidDays: z.number().int().min(1).max(365),
  defaultTerms: optText(5000),
  followUpsEnabled: z.boolean(),
  financeChargeEnabled: z.boolean(),
  financeChargeBps: bps.max(10000),
  financeChargeGraceDays: z.number().int().min(0).max(365),
  financeChargeCaption: text(200),
});

export const publicDecisionSchema = z.object({
  token: z.string().min(20).max(64),
  decision: z.enum(["accept", "decline"]),
  name: text(120).optional(),
  reason: optText(1000),
  selectedOptionalIds: z.array(z.string().max(40)).max(300).default([]),
  selectedOptionId: z.string().max(40).optional(),
  // Drawn signature as a PNG data URL. Kept inline (a few KB); never fetched as a URL by the server or the PDF renderer.
  signature: z.string().max(300_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/, "Draw your signature again").optional(),
}).refine((d) => d.decision !== "accept" || !!d.signature, { message: "Draw your signature to accept", path: ["signature"] });

export const commentSchema = z.object({ token: z.string().min(20).max(64), body: text(2000).min(1) });

export const paymentSchema = z.object({
  amount: z.number().int().min(1, "Enter an amount above zero").max(1e12),
  method: z.enum(["cash", "check", "card", "ach", "other"]),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  note: optText(500),
});
