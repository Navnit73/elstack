import type { Unit } from "@/lib/constants";
import type { BidSettings } from "@/lib/electrical/bid";

export type BLine = {
  _id: string; description: string; qty: number; qtyFormula?: string; unit: Unit; unitCost: number; unitPrice: number; markupBps: number;
  taxable: boolean; optional: boolean; selected: boolean; notes?: string; photoUrls: string[]; priceBookItemId?: string;
};
export type BSection = { _id: string; title: string; items: BLine[] };
export type BOption = { _id: string; name: string; sections: BSection[] };
export type Adjust = { type: "percent" | "fixed"; value: number };
export type BQuote = {
  _id: string; number: string; title: string; status: string; publicToken: string; customerId: string | null; editRev: number;
  jobAddress?: { line1?: string; city?: string; region?: string; postalCode?: string };
  sections: BSection[]; options: BOption[]; selectedOptionId: string | null; discount: Adjust; deposit: Adjust; taxRateBps: number; validUntil: string | null;
  intro?: string; terms?: string; exclusions?: string; warranty?: string; customerNotes?: string; internalNotes?: string; layout: "classic" | "modern" | "compact";
  bidSettings: BidSettings;
};
export type BOrg = { currency: string; locale: string; defaultMarkupBps: number; name: string; email?: string | null; canOptions: boolean };
export type BCustomer = { id: string; name: string; email: string | null; phone?: string | null } | null;

/** 24-hex id so new subdocuments are valid ObjectIds when saved. */
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");

/** Deep copy with fresh ids, so a copied option's lines never share ids with the original. */
export const cloneSections = (sections: BSection[]): BSection[] =>
  sections.map((s) => ({ ...s, _id: newId(), items: s.items.map((i) => ({ ...i, _id: newId(), photoUrls: [...i.photoUrls] })) }));

export const UNIT_LABEL: Record<Unit, string> = { ea: "each", hr: "hour", sqft: "sq ft", lf: "lin ft", sqyd: "sq yd", day: "day", lump: "lump sum" };
