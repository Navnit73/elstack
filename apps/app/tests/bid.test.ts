import { describe, expect, it } from "vitest";
import { adjustSellPrices, calculateBidSummary, DEFAULT_BID_SETTINGS } from "@/lib/electrical/bid";

const line = (over: Record<string, unknown> = {}) => ({ qty: 1, unit: "ea", unitCost: 0, unitPrice: 0, markupBps: 0, taxable: true, optional: false, selected: false, ...over });
const quote = {
  sections: [{
    title: "Kitchen",
    items: [
      line({ description: "Licensed electrician", qty: 10, unit: "hr", unitCost: 4500, unitPrice: 11000 }),
      line({ description: "Duplex receptacle", qty: 10, unitCost: 1000, unitPrice: 2000 }),
      line({ description: "Optional dimmer", qty: 1, unitCost: 5000, unitPrice: 10000, optional: true }),
    ],
  }],
  discount: { type: "percent" as const, value: 1000 },
  taxRateBps: 825,
  deposit: { type: "percent" as const, value: 0 },
  bidSettings: DEFAULT_BID_SETTINGS,
};

describe("bid summary", () => {
  it("separates materials, labor, overhead and lost time, and respects the shared totals", () => {
    const s = calculateBidSummary(quote);
    expect(s.revenue).toBe(117000); // 10 hr x $110 + 10 x $20, less 10% discount; optional line excluded
    expect(s.laborCost).toBe(45000);
    expect(s.laborHours).toBe(10);
    expect(s.materialCost).toBe(10000);
    expect(s.directCost).toBe(55000);
    expect(s.overhead).toBe(8250);
    expect(s.lostTime).toBe(2250);
    expect(s.totalCost).toBe(65500);
    expect(s.profit).toBe(51500);
    expect(s.marginBps).toBe(4402);
    expect(s.markupBps).toBe(7863);
    expect(s.targetPrice).toBe(87333);
    expect(s.targetGap).toBe(-29667);
    expect(s.recommendedBps).toBe(-2536);
    expect(s.phases[0].revenue).toBe(117000);
    expect(s.phases[0].profit).toBe(62000);
  });

  it("uses defaults when the quote has no saved assumptions", () => {
    const s = calculateBidSummary({ ...quote, bidSettings: undefined });
    expect(s.overhead).toBe(8250);
    expect(s.lostTime).toBe(2250);
    expect(s.targetMarginBps).toBe(2500);
  });

  it("adjusts labor or material sell prices by section, recomputing markup against cost", () => {
    const labor = adjustSellPrices(quote, { kind: "labor", section: 0, bps: 1000 });
    const laborLine = labor.sections[0].items[0];
    expect(laborLine.unitPrice).toBe(12100);
    expect(laborLine.unitCost).toBe(4500);
    expect(laborLine.markupBps).toBe(16889); // 12100 / 4500 - 1
    expect(labor.sections[0].items[1].unitPrice).toBe(2000);

    const material = adjustSellPrices(quote, { kind: "material", section: null, bps: -2000 });
    expect(material.sections[0].items[0].unitPrice).toBe(11000);
    expect(material.sections[0].items[1].unitPrice).toBe(1600);
    expect(material.sections[0].items[2].unitPrice).toBe(8000); // optional lines are price-adjusted too

    const original = adjustSellPrices(quote, { kind: "all", section: null, bps: 0 });
    expect(original.sections[0].items[0].unitPrice).toBe(11000);
  });
});

describe("bid target edge cases", () => {
  it("does not suggest a percentage change when there are no priced lines", () => {
    const s = calculateBidSummary({
      sections: [{ title: "Labor only", items: [line({ qty: 10, unit: "hr", unitCost: 4500, unitPrice: 0 })] }],
      discount: { type: "percent", value: 0 }, taxRateBps: 0, deposit: { type: "percent", value: 0 }, bidSettings: DEFAULT_BID_SETTINGS,
    });
    expect(s.revenue).toBe(0);
    expect(s.totalCost).toBe(54000); // 45,000 labor + 15% overhead + 5% lost time
    expect(s.targetGap).toBeGreaterThan(0);
    expect(s.recommendedBps).toBe(0);
  });

  it("caps target margin at 95% because 100% is unreachable", () => {
    const s = calculateBidSummary({ ...quote, bidSettings: { overheadBps: 1500, lostTimeBps: 500, targetMarginBps: 10000 } });
    expect(s.targetMarginBps).toBe(9500);
    expect(s.targetPrice).toBe(s.totalCost * 20);
  });
});

describe("bid target with a fixed discount", () => {
  it("sizes the price change so the fixed discount still lands on the target net price", () => {
    const s = calculateBidSummary({ ...quote, discount: { type: "fixed", value: 13000 } });
    expect(s.revenue).toBe(117000);
    expect(s.targetPrice).toBe(87333);
    expect(s.recommendedBps).toBe(-2282);
  });
});

describe("bid target without a cost base", () => {
  it("does not suggest a price cut when no material or labor cost is entered", () => {
    const s = calculateBidSummary({
      sections: [{ title: "Price only", items: [line({ qty: 1, unitCost: 0, unitPrice: 100000 })] }],
      discount: { type: "percent", value: 0 }, taxRateBps: 0, deposit: { type: "percent", value: 0 }, bidSettings: DEFAULT_BID_SETTINGS,
    });
    expect(s.totalCost).toBe(0);
    expect(s.marginBps).toBe(10000);
    expect(s.recommendedBps).toBe(0);
  });
});
