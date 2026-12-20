"use client";
import { useState } from "react";
import { ChevronUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/MoneyInput";
import type { Totals } from "@/lib/money/totals";
import { cn } from "@/lib/utils";
import type { Adjust } from "./types";

type Props = { totals: Totals; m: (n: number) => string; sym: string; taxRateBps: number; discount: Adjust; deposit: Adjust; onChange: (p: { taxRateBps?: number; discount?: Adjust; deposit?: Adjust }) => void; targetMarginBps?: number };

function AdjustField({ label, value, sym, onChange }: { label: string; value: Adjust; sym: string; onChange: (a: Adjust) => void }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex gap-1">
        <select aria-label={`${label} type`} value={value.type} onChange={(e) => onChange({ type: e.target.value as Adjust["type"], value: 0 })} className="h-11 rounded-lg border bg-card px-2 text-sm">
          <option value="percent">%</option><option value="fixed">{sym}</option>
        </select>
        {value.type === "percent" ? (
          <Input inputMode="decimal" className="tabular text-right" defaultValue={value.value / 100} key={`${value.type}${value.value}`}
            onBlur={(e) => { const bps = Math.round(Number(e.target.value || 0) * 100); if (Number.isFinite(bps) && bps >= 0 && bps <= 10000) onChange({ ...value, value: bps }); }} />
        ) : (
          <MoneyInput prefix={sym} value={value.value} onChange={(v) => onChange({ ...value, value: Math.max(0, v) })} />
        )}
      </div>
    </div>
  );
}

export function TotalsBar({ totals, m, sym, taxRateBps, discount, deposit, onChange, targetMarginBps = 2000 }: Props) {
  const [open, setOpen] = useState(false);
  const lowMargin = totals.subtotal > 0 && totals.marginBps < targetMarginBps;
  return (
    <div className="border-t bg-card">
      {open && (
        <div className="border-b">
        <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-3 px-4 py-4 sm:grid-cols-3 md:px-6">
          <div className="space-y-1.5">
            <Label htmlFor="tax">Tax rate %</Label>
            <Input id="tax" inputMode="decimal" className="tabular text-right" defaultValue={taxRateBps / 100} key={taxRateBps}
              onBlur={(e) => { const bps = Math.round(Number(e.target.value || 0) * 100); if (Number.isFinite(bps) && bps >= 0 && bps <= 10000) onChange({ taxRateBps: bps }); }} />
          </div>
          <AdjustField label="Discount" value={discount} sym={sym} onChange={(d) => onChange({ discount: d })} />
          <AdjustField label="Deposit on acceptance" value={deposit} sym={sym} onChange={(d) => onChange({ deposit: d })} />
        </div>
        </div>
      )}
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 py-3 text-left md:px-6">
        <dl className="tabular grid flex-1 grid-cols-3 gap-2 text-xs sm:grid-cols-5 sm:text-sm">
          <div className="hidden sm:block"><dt className="text-muted-foreground">Subtotal</dt><dd>{m(totals.subtotal)}</dd></div>
          <div className="hidden sm:block"><dt className="text-muted-foreground">Tax{totals.discount > 0 ? " · disc." : ""}</dt><dd>{m(totals.tax)}{totals.discount > 0 && ` · -${m(totals.discount)}`}</dd></div>
          <div><dt className="text-muted-foreground">Margin</dt><dd className={cn(lowMargin && "font-medium text-warning")}>{(totals.marginBps / 100).toFixed(0)}%</dd></div>
          <div><dt className="text-muted-foreground">Deposit</dt><dd>{m(totals.deposit)}</dd></div>
          <div className="text-right"><dt className="text-muted-foreground">Total</dt><dd className="text-base font-semibold sm:text-lg">{m(totals.total)}</dd></div>
        </dl>
        <ChevronUp className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !open && "rotate-180")} aria-hidden />
        <span className="sr-only">Edit tax, discount and deposit</span>
      </button>
    </div>
  );
}
