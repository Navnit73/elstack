// Aggregation for the printable estimate documents. Pure helpers so the page, tests and CSV all agree.
import { roundMinor } from "@/lib/money";
import { lineCost, lineTotal } from "@/lib/money/totals";

type DocLine = {
  description: string;
  qty: number;
  unit: string;
  unitCost: number;
  unitPrice: number;
  taxable: boolean;
  optional?: boolean | null;
  selected?: boolean | null;
};
type DocSection = { title: string; items: DocLine[] };

export const includedLine = (l: { optional?: boolean | null; selected?: boolean | null }) => !(l.optional && !l.selected);

export type MaterialRow = { description: string; unit: string; quantity: number; unitCost: number; extendedCost: number };
export type MaterialList = { rows: MaterialRow[]; materialCost: number; laborCost: number; laborHours: number; sellTotal: number };

/** Aggregate material lines by description, unit and cost; labor hours/cost are reported separately. */
export function buildMaterialList(sections: DocSection[]): MaterialList {
  const groups = new Map<string, MaterialRow>();
  let materialCost = 0, laborCost = 0, laborHours = 0, sellTotal = 0;
  for (const s of sections) {
    for (const l of s.items) {
      if (!includedLine(l)) continue;
      sellTotal += lineTotal(l);
      if (l.unit === "hr") {
        laborCost += lineCost(l);
        laborHours += l.qty;
        continue;
      }
      materialCost += lineCost(l);
      const key = `${l.description}\u0000${l.unit}\u0000${l.unitCost}`;
      const row = groups.get(key) ?? { description: l.description, unit: l.unit, quantity: 0, unitCost: l.unitCost, extendedCost: 0 };
      row.quantity += l.qty;
      row.extendedCost += lineCost(l);
      groups.set(key, row);
    }
  }
  return {
    rows: [...groups.values()].map((r) => ({ ...r, quantity: Math.round(r.quantity * 10000) / 10000, extendedCost: roundMinor(r.extendedCost) }))
      .sort((a, b) => a.description.localeCompare(b.description) || a.unitCost - b.unitCost),
    materialCost, laborCost, laborHours: Math.round(laborHours * 100) / 100, sellTotal,
  };
}
