"use client";
import { type ReactNode } from "react";
import { Calculator, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney, roundMinor } from "@/lib/money";
import { TAKEOFF_CATEGORIES, type TakeoffCatalogItem } from "@/lib/electrical/catalog";
import {
  BREAKER_AMPS, DEVICE_LABEL, DEVICE_TYPES, METHOD_LABEL, WIRING_METHODS, WIRE_SIZES,
  type BreakerAmps, type DeviceType, type TakeoffRow, type WireSize,
} from "@/lib/electrical/takeoff";
import type { TakeoffQuoteSection } from "@/lib/electrical/toQuote";
import { useTakeoff } from "./useTakeoff";

type SubmitPayload = { rows: TakeoffRow[]; wastePct: number; sections: TakeoffQuoteSection[] };

/**
 * The electrical takeoff window: device counts become cable, conduit, boxes, plates, breakers,
 * fittings and labor. It recalculates every time a quantity, wiring method or wire size changes.
 */
export function TakeoffEstimator({
  catalog, currency, locale, onSubmit, submitLabel, pending = false, header, note, stickySubmit = true,
}: {
  catalog: TakeoffCatalogItem[]; currency: string; locale: string; onSubmit: (p: SubmitPayload) => void;
  submitLabel: string; pending?: boolean; header?: ReactNode; note?: string; stickySubmit?: boolean;
}) {
  const t = useTakeoff(catalog);
  const m = (n: number) => formatMoney(n, currency, locale);
  const marginBps = t.subtotal > 0 ? Math.round(((t.subtotal - t.cost) / t.subtotal) * 10000) : 0;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!t.result.totalCircuits) return;
    onSubmit({ rows: t.rows, wastePct: t.wastePct, sections: t.buildSections() });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {header}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-primary">Electrical takeoff</p>
          <h2 className="font-medium">Device counts in, materials and labor out</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">One row is one circuit: its own home run and breaker. Counts can be changed at any time.</p>
        </div>
        <div className="flex items-end gap-3">
          <div className="w-24">
            <Label htmlFor="takeoff-waste" className="text-xs text-muted-foreground">Waste %</Label>
            <Input id="takeoff-waste" inputMode="decimal" min={0} max={50} className="tabular text-right" value={t.wastePct}
              onChange={(e) => t.setWastePct(Math.min(50, Math.max(0, Number(e.target.value) || 0)))} />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {t.rows.map((row, n) => {
          const summary = t.result.rows.find((r) => r.id === row.id);
          return (
            <section key={row.id} className="rounded-xl border bg-card p-3">
              <div className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted font-mono text-xs text-muted-foreground">{n + 1}</span>
                <Label htmlFor={`${row.id}-label`} className="sr-only">Circuit name</Label>
                <Input id={`${row.id}-label`} value={row.label} aria-label="Circuit name" placeholder="e.g. Kitchen receptacles"
                  onChange={(e) => t.patchRow(row.id, { label: e.target.value })} className="h-9 flex-1 border-transparent bg-transparent px-1 font-medium shadow-none focus-visible:border-ring" />
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove circuit" disabled={t.rows.length === 1} onClick={() => t.removeRow(row.id)}>
                  <Trash2 />
                </Button>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label htmlFor={`${row.id}-device`} className="text-xs text-muted-foreground">Point type</Label>
                  <select id={`${row.id}-device`} value={row.deviceType} onChange={(e) => {
                    const deviceType = e.target.value as DeviceType;
                    t.patchRow(row.id, { deviceType, ...(deviceType === "dedicated" ? { quantity: 1 } : {}) });
                  }} className="h-11 w-full rounded-lg border bg-card px-2 text-sm">
                    {DEVICE_TYPES.map((d) => <option key={d} value={d}>{DEVICE_LABEL[d]}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  {row.deviceType === "dedicated" ? (
                    <>
                      <span className="block text-xs text-muted-foreground">Circuits</span>
                      <div className="flex h-11 items-center rounded-lg border bg-muted px-3 text-sm tabular">1 <span className="ml-1 text-xs text-muted-foreground">per row</span></div>
                    </>
                  ) : (
                    <>
                      <Label htmlFor={`${row.id}-qty`} className="text-xs text-muted-foreground">Quantity</Label>
                      <Input id={`${row.id}-qty`} type="number" min={1} max={5000} step={1} inputMode="numeric" className="tabular" value={row.quantity}
                        onChange={(e) => t.patchRow(row.id, { quantity: Math.min(5000, Math.max(1, Math.round(Number(e.target.value) || 1))) })} />
                    </>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${row.id}-method`} className="text-xs text-muted-foreground">Wiring method</Label>
                  <select id={`${row.id}-method`} value={row.method} onChange={(e) => t.patchRow(row.id, { method: e.target.value as TakeoffRow["method"] })}
                    className="h-11 w-full rounded-lg border bg-card px-2 text-sm">
                    {WIRING_METHODS.map((w) => <option key={w} value={w}>{METHOD_LABEL[w]}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${row.id}-wire`} className="text-xs text-muted-foreground">Wire size</Label>
                  <select id={`${row.id}-wire`} value={row.wireSize} onChange={(e) => t.patchRow(row.id, { wireSize: Number(e.target.value) as WireSize })}
                    className="h-11 w-full rounded-lg border bg-card px-2 text-sm">
                    {WIRE_SIZES.map((w) => <option key={w} value={w}>{w} AWG</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${row.id}-amps`} className="text-xs text-muted-foreground">Breaker</Label>
                  <select id={`${row.id}-amps`} value={row.amps} onChange={(e) => t.patchRow(row.id, { amps: Number(e.target.value) as BreakerAmps })}
                    className="h-11 w-full rounded-lg border bg-card px-2 text-sm">
                    {BREAKER_AMPS.map((a) => <option key={a} value={a}>{a}A {a >= 30 ? "double-pole" : "single-pole"}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${row.id}-branch`} className="text-xs text-muted-foreground">{row.deviceType === "dedicated" ? "Branch ft / circuit" : "Branch ft / point"}</Label>
                  <Input id={`${row.id}-branch`} type="number" min={0} max={10000} step="any" inputMode="decimal" className="tabular" value={row.branchFeet}
                    onChange={(e) => t.patchRow(row.id, { branchFeet: Math.min(10000, Math.max(0, Number(e.target.value) || 0)) })} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${row.id}-home`} className="text-xs text-muted-foreground">{row.deviceType === "dedicated" ? "Home run ft / circuit" : "Home run ft"}</Label>
                  <Input id={`${row.id}-home`} type="number" min={0} max={10000} step="any" inputMode="decimal" className="tabular" value={row.homeRunFeet}
                    onChange={(e) => t.patchRow(row.id, { homeRunFeet: Math.min(10000, Math.max(0, Number(e.target.value) || 0)) })} />
                </div>
                <div className="hidden items-end pb-1 sm:flex">
                  {row.method === "nm" || row.method === "mc"
                    ? <span className="text-xs text-muted-foreground">Cable run: {summary?.wireFeet ?? 0} ft</span>
                    : <span className="text-xs text-muted-foreground">Conduit: {summary?.conduitFeet ?? 0} ft</span>}
                </div>
              </div>
              {summary && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {summary.breaker} · {summary.wireFeet} ft total run{summary.conduitFeet > 0 ? ` · ${summary.conduitFeet} ft conduit` : ""} · {summary.laborHours} labor hr
                </p>
              )}
            </section>
          );
        })}
      </div>

      <Button type="button" variant="outline" onClick={t.addRow}><Plus /> Add circuit</Button>

      <section className="rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <h3 className="font-medium">Takeoff result</h3>
            <p className="text-xs text-muted-foreground">{t.result.totalDevices} points · {t.result.totalCircuits} circuits · {t.result.totalLaborHours} labor hr</p>
          </div>
          <div className="tabular text-right">
            <p className="text-xs text-muted-foreground">Estimate before tax</p>
            <p className="tabular font-medium">{m(t.subtotal)}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
          {[
            ["Materials", m(t.material)],
            ["Labor", m(t.labor)],
            ["Estimated cost", m(t.cost)],
            ["Gross margin", `${(marginBps / 100).toFixed(1)}%`],
          ].map(([label, value]) => (
            <div key={label} className="bg-card px-4 py-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="tabular mt-0.5 font-medium">{value}</p>
            </div>
          ))}
        </div>
        <div className="max-h-80 overflow-y-auto border-t">
          {TAKEOFF_CATEGORIES.map((cat) => {
            const lines = t.priced.filter((l) => l.category === cat);
            if (!lines.length) return null;
            return (
              <div key={cat} className="border-b last:border-b-0">
                <p className="bg-muted/40 px-4 py-1.5 text-xs font-medium text-muted-foreground">{cat}</p>
                <ul className="divide-y">
                  {lines.map((l) => (
                    <li key={l.sku} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                      <span className="min-w-0 truncate">{l.item.description}</span>
                      <span className="tabular shrink-0 text-muted-foreground">{l.quantity} {l.unit === "lf" ? "ft" : l.unit} × {m(l.item.unitPrice)}</span>
                      <span className="tabular w-20 shrink-0 text-right">{m(roundMinor(l.quantity * l.item.unitPrice))}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <p className="text-xs text-muted-foreground">{note ?? "Line prices follow your price book, with the built-in electrical catalog as a fallback. Tax, discount, customer pricing and margin adjustments are set on the quote."}</p>
      <div className={stickySubmit ? "sticky bottom-0 -mx-1 border-t bg-background/95 px-1 py-3 backdrop-blur" : "pt-1"}>
        <Button type="submit" variant="accent" className="w-full" disabled={!t.result.totalCircuits} pending={pending}>
          <Calculator /> {submitLabel}
        </Button>
      </div>
    </form>
  );
}
