import { describe, expect, it } from "vitest";
import { buildMaterialList } from "@/lib/electrical/documents";

const line = (over: Record<string, unknown>) => ({ description: "X", qty: 1, unit: "ea", unitCost: 0, unitPrice: 0, taxable: true, optional: false, selected: false, ...over });

describe("estimate documents", () => {
  it("aggregates materials, separates labor and ignores unticked optional add-ons", () => {
    const list = buildMaterialList([
      { title: "Devices", items: [
        line({ description: "Duplex receptacle, 15A", qty: 10, unitCost: 325, unitPrice: 850 }),
        line({ description: "Device box, 1-gang", qty: 10, unitCost: 180, unitPrice: 425 }),
        line({ description: "Optional dimmer", qty: 2, unitCost: 5000, unitPrice: 10000, optional: true }),
      ] },
      { title: "Repeat and labor", items: [
        line({ description: "Duplex receptacle, 15A", qty: 5, unitCost: 325, unitPrice: 850 }),
        line({ description: "Licensed electrician", qty: 10, unit: "hr", unitCost: 4500, unitPrice: 11000 }),
        line({ description: "Ticked add-on", qty: 1, unitCost: 1000, unitPrice: 2000, optional: true, selected: true }),
      ] },
    ]);
    expect(list.rows.map((r) => [r.description, r.quantity, r.unitCost, r.extendedCost])).toEqual([
      ["Device box, 1-gang", 10, 180, 1800],
      ["Duplex receptacle, 15A", 15, 325, 4875],
      ["Ticked add-on", 1, 1000, 1000],
    ]);
    expect(list.materialCost).toBe(1800 + 4875 + 1000);
    expect(list.laborCost).toBe(45000);
    expect(list.laborHours).toBe(10);
    expect(list.sellTotal).toBe(127000 + 2000); // unticked optional not included
  });
});
