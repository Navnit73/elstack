"use client";
import { useMemo, useState } from "react";
import { Target } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatMoney } from "@/lib/money";
import { calculateBidSummary, type BidSettings, type PriceAdjustment } from "@/lib/electrical/bid";
import type { BQuote } from "@/components/quote/types";
import { cn } from "@/lib/utils";

const pct = (bps: number) => `${(bps / 100).toFixed(1)}%`;

/** Bid summary window: the estimator's cost and margin view, plus price adjustments by phase. */
export function BidSummarySheet({
  open, onOpenChange, quote, currency, locale, canAdjust, onSettingsChange, onAdjust,
}: {
  open: boolean; onOpenChange: (open: boolean) => void; quote: BQuote; currency: string; locale: string; canAdjust: boolean;
  onSettingsChange: (settings: BidSettings) => void; onAdjust: (adjustment: PriceAdjustment) => void;
}) {
  const m = (n: number) => formatMoney(n, currency, locale);
  const s = useMemo(() => calculateBidSummary({
    sections: quote.sections, discount: quote.discount, taxRateBps: quote.taxRateBps, deposit: quote.deposit, bidSettings: quote.bidSettings,
  }), [quote.sections, quote.discount, quote.taxRateBps, quote.deposit, quote.bidSettings]);
  const [kind, setKind] = useState<PriceAdjustment["kind"]>("labor");
  const [scope, setScope] = useState("");
  const [percent, setPercent] = useState("10");
  const settings = quote.bidSettings;

  const maxFor: Record<keyof BidSettings, number> = { overheadBps: 10000, lostTimeBps: 10000, targetMarginBps: 9500 };
  const setPct = (key: keyof BidSettings, value: string) => {
    const bps = Math.round(Number(value || 0) * 100);
    if (!Number.isFinite(bps) || bps < 0 || bps > maxFor[key]) return;
    onSettingsChange({ ...settings, [key]: bps });
  };

  const apply = (a: PriceAdjustment) => {
    if (!a.bps) return void toast.error("Enter a price adjustment above 0% or below 0%.");
    onAdjust(a);
  };
  const applyTarget = () => {
    if (!s.recommendedBps) return void toast("The quote already prices at your target margin.");
    apply({ kind: "all", section: null, bps: s.recommendedBps });
  };
  const applyCustom = () => {
    const bps = Math.round(Number(percent || 0) * 100);
    if (!Number.isFinite(bps) || bps === 0) return void toast.error("Enter a price adjustment, for example 10 or -5.");
    apply({ kind, section: scope === "" ? null : Number(scope), bps });
  };

  const cards: [string, string, string?][] = [
    ["Sell price (before tax)", m(s.revenue), s.revenue ? "after discount" : "add lines first"],
    ["Direct materials", m(s.materialCost)],
    ["Labor", `${m(s.laborCost)} · ${s.laborHours} hr`],
    ["Overhead", m(s.overhead), `${pct(settings.overheadBps)} of cost`],
    ["Lost time allowance", m(s.lostTime), `${pct(settings.lostTimeBps)} of labor`],
    ["Total cost", m(s.totalCost)],
    ["Profit", m(s.profit), `${pct(s.marginBps)} margin`],
    ["Markup on cost", s.totalCost > 0 ? pct(s.markupBps) : "—"],
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Bid summary</SheetTitle>
          <SheetDescription>Internal only. Check cost, profit and margin, then adjust prices without changing your material costs.</SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-4 pb-8">
          <section>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4">
              {cards.map(([label, value, sub]) => (
                <div key={label} className="bg-card p-3">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="tabular mt-1 font-medium">{value}</p>
                  {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Customer prices come from the same totals as the quote, public page and PDF. Tax is {m(s.tax)}.</p>
          </section>

          <section className="rounded-xl border bg-card p-4">
            <h2 className="font-medium">Bid assumptions</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Saved with this quote. They never appear on the customer&rsquo;s copy.</p>
            <fieldset disabled={!canAdjust} className="mt-3 grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="bid-overhead" className="text-xs">Overhead %</Label>
                <Input id="bid-overhead" inputMode="decimal" className="tabular text-right" key={`oh${settings.overheadBps}`} defaultValue={settings.overheadBps / 100}
                  onBlur={(e) => setPct("overheadBps", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bid-lost" className="text-xs">Lost time %</Label>
                <Input id="bid-lost" inputMode="decimal" className="tabular text-right" key={`lt${settings.lostTimeBps}`} defaultValue={settings.lostTimeBps / 100}
                  onBlur={(e) => setPct("lostTimeBps", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bid-target" className="text-xs">Target margin %</Label>
                <Input id="bid-target" inputMode="decimal" className="tabular text-right" key={`tm${settings.targetMarginBps}`} defaultValue={settings.targetMarginBps / 100}
                  onBlur={(e) => setPct("targetMarginBps", e.target.value)} />
              </div>
            </fieldset>
          </section>

          <section className="rounded-xl border bg-card p-4">
            <h2 className="flex items-center gap-2 font-medium"><Target className="size-4 text-primary" /> Target margin</h2>
            {s.totalCost > 0 ? (
              <>
                <div className="tabular mt-3 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Target sell price (before tax)</span><span className="font-medium">{m(s.targetPrice)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Target profit at {pct(s.targetMarginBps)}</span><span>{m(s.targetProfit)}</span></div>
                  <div className={cn("flex justify-between", s.targetGap > 0 ? "text-warning" : "text-success")}>
                    <span>{s.targetGap > 0 ? "Still to add" : s.targetGap < 0 ? "Above target by" : "On target"}</span>
                    <span>{m(Math.abs(s.targetGap))}</span>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {s.revenue <= 0 && s.targetGap > 0
                    ? "Add priced lines to the quote first. A percentage change on zero prices cannot reach the target."
                    : s.recommendedBps > 0 ? `Raise prices about ${pct(s.recommendedBps)} to hit the target.` : s.recommendedBps < 0 ? `Lower prices about ${pct(Math.abs(s.recommendedBps))} to hit the target.` : "The current price is already at the target."}
                </p>
                {canAdjust && s.revenue > 0 && (
                  <Button className="mt-3 w-full" variant="outline" onClick={applyTarget}>
                    Apply {s.recommendedBps >= 0 ? "+" : ""}{pct(s.recommendedBps)} to all prices
                  </Button>
                )}
              </>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">Add material or labor costs on at least one line. A target margin needs a cost base.</p>
            )}
          </section>

          {canAdjust && (
            <section className="rounded-xl border bg-card p-4">
              <h2 className="font-medium">Adjust labor or materials</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">For degree of difficulty, lost time or a section that is under-priced. Sell prices move; costs stay the same.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="adj-kind" className="text-xs">What to adjust</Label>
                  <select id="adj-kind" value={kind} onChange={(e) => setKind(e.target.value as PriceAdjustment["kind"])} className="h-11 w-full rounded-lg border bg-card px-3 text-sm">
                    <option value="labor">Labor lines (hourly)</option>
                    <option value="material">Material lines</option>
                    <option value="all">All prices</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adj-scope" className="text-xs">Where</Label>
                  <select id="adj-scope" value={scope} onChange={(e) => setScope(e.target.value)} className="h-11 w-full rounded-lg border bg-card px-3 text-sm">
                    <option value="">Whole quote</option>
                    {quote.sections.map((sec, i) => <option key={sec._id} value={String(i)}>{sec.title || `Section ${i + 1}`}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adj-percent" className="text-xs">Change %</Label>
                  <Input id="adj-percent" inputMode="decimal" className="tabular text-right" value={percent} onChange={(e) => setPercent(e.target.value)} />
                </div>
                <div className="flex items-end">
                  <Button className="w-full" onClick={applyCustom}>Apply price change</Button>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Example: 10 raises prices 10%, -5 lowers them 5%. Individual lines can still be edited in the builder.</p>
            </section>
          )}

          {s.phases.length > 0 && (
            <section className="overflow-hidden rounded-xl border bg-card">
              <div className="border-b px-4 py-3">
                <h2 className="font-medium">By phase</h2>
                <p className="text-xs text-muted-foreground">Direct costs; overhead and lost time are calculated on the whole quote above.</p>
              </div>
              <ul className="divide-y">
                {s.phases.map((p, i) => (
                  <li key={`${p.title}-${i}`} className="px-4 py-3 text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-medium">{p.title || "Untitled phase"}</span>
                      <span className="tabular shrink-0">{m(p.revenue)}</span>
                    </div>
                    <p className="tabular mt-1 text-xs text-muted-foreground">
                      {m(p.materialCost)} materials · {m(p.laborCost)} labor ({p.laborHours} hr) · {m(p.profit)} direct profit ({pct(p.marginBps)})
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
