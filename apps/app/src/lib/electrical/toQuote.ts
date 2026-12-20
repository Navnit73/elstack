// Convert a calculated takeoff into normal quote sections. The lines stay editable in the builder.
import { catalogItem, withMarkup, type TakeoffCategory, type TakeoffCatalogItem } from "./catalog";
import type { TakeoffResult } from "./takeoff";
import type { Unit } from "@/lib/constants";

const PHASES: { title: string; categories: TakeoffCategory[] }[] = [
  { title: "Devices & boxes", categories: ["Devices", "Boxes & plates"] },
  { title: "Wiring & raceway", categories: ["Branch wiring", "Conduit & fittings"] },
  { title: "Breakers", categories: ["Breakers"] },
  { title: "Labor", categories: ["Labor"] },
];

export type TakeoffQuoteLine = {
  _id: string;
  description: string;
  qty: number;
  unit: Unit;
  unitCost: number;
  unitPrice: number;
  markupBps: number;
  taxable: boolean;
  optional: boolean;
  selected: boolean;
  photoUrls: string[];
  priceBookItemId?: string;
};
export type TakeoffQuoteSection = { _id: string; title: string; items: TakeoffQuoteLine[] };

/** Build editable quote sections from the takeoff, using the org's current price book values. */
export function takeoffToSections(result: TakeoffResult, catalog: TakeoffCatalogItem[], makeId: () => string): TakeoffQuoteSection[] {
  const bySku = new Map(catalog.map((c) => [c.sku, c]));
  return PHASES.map((phase) => {
    const lines = result.lines.filter((l) => phase.categories.includes(l.category));
    return {
      _id: makeId(),
      title: phase.title,
      items: lines.map((l) => {
        const item = bySku.get(l.sku) ?? withMarkup(catalogItem(l.sku)!);
        return {
          _id: makeId(), description: item.description, qty: l.quantity, unit: l.unit, unitCost: item.unitCost, unitPrice: item.unitPrice,
          markupBps: item.markupBps, taxable: item.taxable, optional: false, selected: false, photoUrls: [],
          priceBookItemId: item.priceBookItemId ?? undefined,
        };
      }),
    };
  }).filter((s) => s.items.length > 0);
}
