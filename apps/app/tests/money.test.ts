import { describe, expect, it } from "vitest";
import { toMinor, formatMoney, roundMinor } from "@/lib/money";
import { evaluateFormula, tryFormula } from "@/lib/money/formula";
import { computeTotals, priceFromMarkup, markupFromPrice } from "@/lib/money/totals";

describe("money", () => {
  it("parses user input to minor units without float drift", () => {
    expect(toMinor("1,234.50")).toBe(123450);
    expect(toMinor("$19.99")).toBe(1999);
    expect(toMinor("0.1")).toBe(10);
    expect(toMinor("abc")).toBeNull();
    expect(toMinor("")).toBeNull();
  });
  it("rounds half away from zero", () => {
    expect(roundMinor(2.5)).toBe(3);
    expect(roundMinor(-2.5)).toBe(-3);
  });
  it("formats by currency", () => {
    expect(formatMoney(123450, "USD")).toBe("$1,234.50");
    expect(formatMoney(123450, "INR", "en-IN")).toBe("₹1,234.50");
  });
});

describe("formula", () => {
  it("evaluates arithmetic safely", () => {
    expect(evaluateFormula("12*10")).toBe(120);
    expect(evaluateFormula("(14 + 2) * 8.5")).toBe(136);
    expect(evaluateFormula("12x10")).toBe(120);
    expect(evaluateFormula("-3+5")).toBe(2);
    expect(evaluateFormula("length*width", { length: 12, width: 10.5 })).toBe(126);
  });
  it("rejects junk and code", () => {
    expect(tryFormula("process.exit()")).toBeNull();
    expect(tryFormula("1/0")).toBeNull();
    expect(tryFormula("2*(3")).toBeNull();
    expect(tryFormula("")).toBeNull();
  });
});

describe("totals", () => {
  const line = (qty: number, unitPrice: number, extra: object = {}) => ({ qty, unitPrice, unitCost: Math.round(unitPrice * 0.6), taxable: true, ...extra });

  it("sums lines, tax and margin in integer cents", () => {
    const t = computeTotals({ sections: [{ items: [line(3, 1999), line(1.5, 10000, { taxable: false })] }], taxRateBps: 825 });
    expect(t.subtotal).toBe(5997 + 15000);
    expect(t.taxableBase).toBe(5997);
    expect(t.tax).toBe(495); // 5997 * 8.25% = 494.75
    expect(t.total).toBe(20997 + 495);
    expect(Number.isInteger(t.total)).toBe(true);
  });

  it("excludes unselected optional lines but reports them", () => {
    const t = computeTotals({ sections: [{ items: [line(1, 10000), line(1, 5000, { optional: true }), line(1, 2000, { optional: true, selected: true })] }], taxRateBps: 0 });
    expect(t.subtotal).toBe(12000);
    expect(t.optionalTotal).toBe(5000);
  });

  it("applies a percent discount pre-tax, prorated to taxable lines", () => {
    const t = computeTotals({ sections: [{ items: [line(1, 10000), line(1, 10000, { taxable: false })] }], taxRateBps: 1000, discount: { type: "percent", value: 1000 } });
    expect(t.discount).toBe(2000);
    expect(t.taxableBase).toBe(9000);
    expect(t.tax).toBe(900);
    expect(t.total).toBe(18900);
  });

  it("caps fixed discount and deposit at the totals", () => {
    const t = computeTotals({ sections: [{ items: [line(1, 1000)] }], taxRateBps: 0, discount: { type: "fixed", value: 5000 }, deposit: { type: "fixed", value: 99999 } });
    expect(t.discount).toBe(1000);
    expect(t.total).toBe(0);
    expect(t.deposit).toBe(0);
  });

  it("computes percent deposit and margin", () => {
    const t = computeTotals({ sections: [{ items: [{ qty: 2, unitCost: 5000, unitPrice: 8000, taxable: false }] }], taxRateBps: 0, deposit: { type: "percent", value: 2500 } });
    expect(t.deposit).toBe(4000);
    expect(t.margin).toBe(6000);
    expect(t.marginBps).toBe(3750);
  });

  it("handles empty quotes", () => {
    const t = computeTotals({ sections: [], taxRateBps: 825 });
    expect(t).toMatchObject({ subtotal: 0, tax: 0, total: 0, marginBps: 0 });
  });

  it("converts markup and price both ways", () => {
    expect(priceFromMarkup(10000, 2500)).toBe(12500);
    expect(markupFromPrice(10000, 12500)).toBe(2500);
    expect(markupFromPrice(0, 500)).toBe(0);
  });
});
