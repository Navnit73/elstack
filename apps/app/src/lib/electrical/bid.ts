// Internal bid model: direct costs, labor, overhead, lost time, profit and target margin.
// Customer prices still come from computeTotals(); this only helps the estimator check a bid.
import { roundMinor } from "@/lib/money";
import { computeTotals, lineCost, lineTotal, markupFromPrice, type TotalsInput } from "@/lib/money/totals";

export type BidSettings = { overheadBps: number; lostTimeBps: number; targetMarginBps: number };
export const DEFAULT_BID_SETTINGS: BidSettings = { overheadBps: 1500, lostTimeBps: 500, targetMarginBps: 2500 };

type BidLine = { qty: number; unit: string; unitCost: number; unitPrice: number; taxable: boolean; optional?: boolean | null; selected?: boolean | null };
type BidSection = { title: string; items: BidLine[] };
export type BidInput = {
  sections: BidSection[];
  discount?: { type: "percent" | "fixed"; value: number } | null;
  taxRateBps?: number;
  deposit?: { type: "percent" | "fixed"; value: number } | null;
  bidSettings?: Partial<BidSettings> | null;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export type BidPhase = {
  title: string;
  revenue: number;
  cost: number;
  laborCost: number;
  materialCost: number;
  laborHours: number;
  profit: number;
  marginBps: number;
};

export type BidSummary = {
  revenue: number; // subtotal after discount, before tax
  tax: number;
  total: number;
  materialCost: number;
  laborCost: number;
  laborHours: number;
  directCost: number;
  overhead: number;
  lostTime: number;
  totalCost: number;
  profit: number;
  marginBps: number;
  markupBps: number;
  targetMarginBps: number;
  targetPrice: number;
  targetProfit: number;
  targetGap: number;
  recommendedBps: number;
  phases: BidPhase[];
};

/** The shared revenue figure, then the estimator's internal costs on top of it. */
export function calculateBidSummary(input: BidInput): BidSummary {
  const settings: BidSettings = {
    overheadBps: input.bidSettings?.overheadBps ?? DEFAULT_BID_SETTINGS.overheadBps,
    lostTimeBps: input.bidSettings?.lostTimeBps ?? DEFAULT_BID_SETTINGS.lostTimeBps,
    targetMarginBps: input.bidSettings?.targetMarginBps ?? DEFAULT_BID_SETTINGS.targetMarginBps,
  };
  const totals = computeTotals(input as TotalsInput);
  const included = (l: BidLine) => !(l.optional && !l.selected);

  let materialCost = 0, laborCost = 0, laborHours = 0;
  for (const s of input.sections) for (const l of s.items) {
    if (!included(l)) continue;
    if (l.unit === "hr") {
      laborCost += lineCost(l);
      laborHours += l.qty;
    } else {
      materialCost += lineCost(l);
    }
  }
  const directCost = materialCost + laborCost;
  const overhead = roundMinor(directCost * (settings.overheadBps / 10000));
  const lostTime = roundMinor(laborCost * (settings.lostTimeBps / 10000));
  const totalCost = directCost + overhead + lostTime;
  const revenue = totals.subtotal - totals.discount;
  const profit = revenue - totalCost;
  const marginBps = revenue > 0 ? Math.round((profit / revenue) * 10000) : 0;
  const markupBps = totalCost > 0 ? Math.round((profit / totalCost) * 10000) : 0;

  // Price that hits the target margin on this cost base. 100% margin is impossible; clamp at 95%.
  const targetMarginBps = Math.min(9500, Math.max(0, settings.targetMarginBps));
  const targetPrice = roundMinor(totalCost / (1 - targetMarginBps / 10000));
  const targetProfit = targetPrice - totalCost;
  const targetGap = targetPrice - revenue;
  // A percentage discount scales with the prices, so scaling net revenue is enough. A fixed
  // discount does not, so the required subtotal is the target net plus the fixed discount.
  const fixedDiscount = input.discount?.type === "fixed";
  const recommendedBps = revenue > 0 && totalCost > 0
    ? Math.round((fixedDiscount ? (targetPrice + totals.discount) / (totals.subtotal || 1) : targetPrice / revenue) * 10000 - 10000)
    : 0;

  // Phase view: allocate the quote's discount across phases by their share of the pre-discount scope.
  const raw = input.sections.map((s) => {
    let rev = 0, cost = 0, labCost = 0, hrs = 0;
    for (const l of s.items) {
      if (!included(l)) continue;
      rev += lineTotal(l);
      cost += lineCost(l);
      if (l.unit === "hr") { labCost += lineCost(l); hrs += l.qty; }
    }
    return { title: s.title, rawRevenue: rev, cost, laborCost: labCost, materialCost: cost - labCost, laborHours: round2(hrs) };
  });
  const phases: BidPhase[] = raw.filter((p) => p.rawRevenue !== 0 || p.cost !== 0).map((p) => {
    const revenue = totals.subtotal > 0 ? p.rawRevenue - roundMinor((totals.discount * p.rawRevenue) / totals.subtotal) : p.rawRevenue;
    const phaseProfit = revenue - p.cost;
    return {
      title: p.title, revenue, cost: p.cost, laborCost: p.laborCost, materialCost: p.materialCost, laborHours: p.laborHours,
      profit: phaseProfit, marginBps: revenue > 0 ? Math.round((phaseProfit / revenue) * 10000) : 0,
    };
  });

  return {
    revenue, tax: totals.tax, total: totals.total, materialCost, laborCost, laborHours: round2(laborHours), directCost, overhead, lostTime, totalCost, profit,
    marginBps, markupBps, targetMarginBps, targetPrice, targetProfit, targetGap, recommendedBps, phases,
  };
}

/**
 * Increase or decrease sell prices for the whole quote or one section. Costs stay put, so margin
 * moves. Amounts are basis points: 1000 = +10%. Supports labor-only, materials-only or everything.
 */
export type PriceAdjustment = { section?: number | null; kind: "all" | "labor" | "material"; bps: number };

type PriceLine = { unit: string; unitPrice: number; unitCost: number; markupBps?: number };

export function adjustSellPrices<T extends { sections: { items: PriceLine[] }[] }>(quote: T, a: PriceAdjustment): T {
  const factor = 1 + Math.max(-9500, Math.min(50000, a.bps)) / 10000;
  const target = (unit: string) => a.kind === "all" || (a.kind === "labor" ? unit === "hr" : unit !== "hr");
  const sections = quote.sections.map((s, si) => (a.section != null && a.section !== si ? s : {
    ...s,
    items: s.items.map((l) => {
      if (!target(l.unit)) return l;
      const unitPrice = Math.max(0, roundMinor(l.unitPrice * factor));
      return { ...l, unitPrice, markupBps: markupFromPrice(l.unitCost, unitPrice) };
    }),
  }));
  return { ...quote, sections } as T;
}
