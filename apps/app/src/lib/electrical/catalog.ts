// Starter electrical materials used by the takeoff calculator. Every row can be priced or
// renamed in the price book; onboarding seeds these same descriptions and SKUs.
import type { Unit } from "@/lib/constants";
import { markupFromPrice } from "@/lib/money/totals";

export const TAKEOFF_CATEGORIES = [
  "Devices",
  "Boxes & plates",
  "Branch wiring",
  "Conduit & fittings",
  "Breakers",
  "Labor",
] as const;
export type TakeoffCategory = (typeof TAKEOFF_CATEGORIES)[number];

export type ElectricalMaterial = {
  sku: string;
  description: string;
  unit: Unit;
  unitCost: number;
  unitPrice: number;
  taxable: boolean;
  category: TakeoffCategory;
};

type Row = [sku: string, description: string, unit: Unit, cost: number, price: number, category: TakeoffCategory, taxable?: boolean];

const rows: Row[] = [
  // Devices
  ["EL-DEV-DUPLEX", "Duplex receptacle, 15A", "ea", 3.25, 8.5, "Devices"],
  ["EL-DEV-GFCI", "GFCI receptacle, 20A", "ea", 19, 38, "Devices"],
  ["EL-DEV-SWITCH", "Single-pole switch, 15A", "ea", 2.8, 7.5, "Devices"],
  ["EL-DEV-LIGHT", "6 in. recessed LED light", "ea", 24, 48, "Devices"],

  // Boxes and plates
  ["EL-BOX-1G", "Device box, 1-gang", "ea", 1.8, 4.25, "Boxes & plates"],
  ["EL-PLATE-1G", "Device plate, 1-gang", "ea", 1.1, 3, "Boxes & plates"],
  ["EL-DEV-WIRENUT", "Wire connector, small", "ea", 0.12, 0.35, "Boxes & plates"],

  // Cable and conductors, priced per linear foot
  ["EL-WIRE-NM-14", "14/2 NM-B cable", "lf", 0.62, 1.15, "Branch wiring"],
  ["EL-WIRE-NM-12", "12/2 NM-B cable", "lf", 0.85, 1.55, "Branch wiring"],
  ["EL-WIRE-NM-10", "10/2 NM-B cable", "lf", 1.7, 3.1, "Branch wiring"],
  ["EL-WIRE-NM-8", "8/2 NM-B cable", "lf", 3.2, 5.8, "Branch wiring"],
  ["EL-WIRE-NM-6", "6/2 NM-B cable", "lf", 5.2, 9.4, "Branch wiring"],
  ["EL-WIRE-MC-14", "14/2 MC cable", "lf", 1.05, 1.9, "Branch wiring"],
  ["EL-WIRE-MC-12", "12/2 MC cable", "lf", 1.35, 2.45, "Branch wiring"],
  ["EL-WIRE-MC-10", "10/2 MC cable", "lf", 2.35, 4.25, "Branch wiring"],
  ["EL-WIRE-MC-8", "8/2 MC cable", "lf", 4.2, 7.6, "Branch wiring"],
  ["EL-WIRE-MC-6", "6/2 MC cable", "lf", 6.6, 11.9, "Branch wiring"],
  ["EL-WIRE-THHN-14", "14 AWG THHN wire", "lf", 0.29, 0.55, "Branch wiring"],
  ["EL-WIRE-THHN-12", "12 AWG THHN wire", "lf", 0.36, 0.68, "Branch wiring"],
  ["EL-WIRE-THHN-10", "10 AWG THHN wire", "lf", 0.72, 1.35, "Branch wiring"],
  ["EL-WIRE-THHN-8", "8 AWG THHN wire", "lf", 1.25, 2.35, "Branch wiring"],
  ["EL-WIRE-THHN-6", "6 AWG THHN wire", "lf", 2.1, 3.95, "Branch wiring"],

  // Raceway
  ["EL-COND-EMT-05", "1/2 in. EMT conduit", "lf", 0.65, 1.3, "Conduit & fittings"],
  ["EL-COND-EMT-07", "3/4 in. EMT conduit", "lf", 0.92, 1.8, "Conduit & fittings"],
  ["EL-COND-EMT-10", "1 in. EMT conduit", "lf", 1.55, 3, "Conduit & fittings"],
  ["EL-COND-PVC-05", "1/2 in. PVC conduit", "lf", 0.38, 0.75, "Conduit & fittings"],
  ["EL-COND-PVC-07", "3/4 in. PVC conduit", "lf", 0.52, 1.05, "Conduit & fittings"],
  ["EL-COND-PVC-10", "1 in. PVC conduit", "lf", 1.05, 2, "Conduit & fittings"],

  ["EL-FIT-EMT-COUP-05", "EMT coupling, 1/2 in.", "ea", 0.55, 1.1, "Conduit & fittings"],
  ["EL-FIT-EMT-COUP-07", "EMT coupling, 3/4 in.", "ea", 0.72, 1.45, "Conduit & fittings"],
  ["EL-FIT-EMT-COUP-10", "EMT coupling, 1 in.", "ea", 1.25, 2.5, "Conduit & fittings"],
  ["EL-FIT-EMT-CONN-05", "EMT connector, 1/2 in.", "ea", 0.95, 1.9, "Conduit & fittings"],
  ["EL-FIT-EMT-CONN-07", "EMT connector, 3/4 in.", "ea", 1.3, 2.6, "Conduit & fittings"],
  ["EL-FIT-EMT-CONN-10", "EMT connector, 1 in.", "ea", 2.2, 4.25, "Conduit & fittings"],
  ["EL-FIT-EMT-STRAP-05", "EMT strap, 1/2 in.", "ea", 0.28, 0.65, "Conduit & fittings"],
  ["EL-FIT-EMT-STRAP-07", "EMT strap, 3/4 in.", "ea", 0.35, 0.85, "Conduit & fittings"],
  ["EL-FIT-EMT-STRAP-10", "EMT strap, 1 in.", "ea", 0.55, 1.25, "Conduit & fittings"],
  ["EL-FIT-PVC-COUP-05", "PVC coupling, 1/2 in.", "ea", 0.4, 0.85, "Conduit & fittings"],
  ["EL-FIT-PVC-COUP-07", "PVC coupling, 3/4 in.", "ea", 0.55, 1.15, "Conduit & fittings"],
  ["EL-FIT-PVC-COUP-10", "PVC coupling, 1 in.", "ea", 0.95, 1.9, "Conduit & fittings"],
  ["EL-FIT-PVC-CONN-05", "PVC connector, 1/2 in.", "ea", 0.75, 1.55, "Conduit & fittings"],
  ["EL-FIT-PVC-CONN-07", "PVC connector, 3/4 in.", "ea", 1.05, 2.15, "Conduit & fittings"],
  ["EL-FIT-PVC-CONN-10", "PVC connector, 1 in.", "ea", 1.8, 3.55, "Conduit & fittings"],
  ["EL-FIT-PVC-STRAP-05", "PVC strap, 1/2 in.", "ea", 0.22, 0.5, "Conduit & fittings"],
  ["EL-FIT-PVC-STRAP-07", "PVC strap, 3/4 in.", "ea", 0.3, 0.7, "Conduit & fittings"],
  ["EL-FIT-PVC-STRAP-10", "PVC strap, 1 in.", "ea", 0.5, 1.15, "Conduit & fittings"],

  ["EL-FIT-CABLE-CONN", "Cable connector, 1/2 in.", "ea", 0.85, 1.75, "Conduit & fittings"],
  ["EL-FIT-CABLE-STAPLE", "Cable staple", "ea", 0.08, 0.25, "Conduit & fittings"],

  // Overcurrent protection
  ["EL-BRK-15", "15A single-pole breaker", "ea", 7, 14, "Breakers"],
  ["EL-BRK-20", "20A single-pole breaker", "ea", 8.5, 17, "Breakers"],
  ["EL-BRK-30", "30A double-pole breaker", "ea", 22, 39, "Breakers"],
  ["EL-BRK-40", "40A double-pole breaker", "ea", 28, 49, "Breakers"],
  ["EL-BRK-50", "50A double-pole breaker", "ea", 32, 56, "Breakers"],

  // Installation labor
  ["EL-LABOR-ELEC", "Licensed electrician", "hr", 45, 110, "Labor", false],
];

export const ELECTRICAL_CATALOG: ElectricalMaterial[] = rows.map(([sku, description, unit, cost, price, category, taxable = true]) => ({
  sku, description, unit, unitCost: Math.round(cost * 100), unitPrice: Math.round(price * 100), taxable, category,
}));

export const TAKEOFF_CATALOG = new Map(ELECTRICAL_CATALOG.map((m) => [m.sku, m]));

export const catalogItem = (sku: string) => TAKEOFF_CATALOG.get(sku);

/** Resolved against an organization's price book, with the starter catalog as a fallback. */
export type TakeoffCatalogItem = ElectricalMaterial & { priceBookItemId?: string | null; markupBps: number };

export const withMarkup = (m: ElectricalMaterial, priceBookItemId?: string | null): TakeoffCatalogItem => ({
  ...m,
  priceBookItemId: priceBookItemId ?? null,
  markupBps: markupFromPrice(m.unitCost, m.unitPrice),
});
