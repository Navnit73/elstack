"use client";
import { getJson } from "@/lib/http";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Boxes, Calculator, PenLine, Search } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounced } from "@/hooks/useDebounced";
import { tryFormula } from "@/lib/money/formula";
import { markupFromPrice } from "@/lib/money/totals";
import type { Unit } from "@/lib/constants";
import { newId, UNIT_LABEL, type BLine } from "./types";

type PBItem = { id: string; name: string; description: string | null; unit: Unit; unitCost: number; unitPrice: number; markupBps: number; taxable: boolean; category: string | null };
type Asm = { id: string; name: string; variables: { key: string; label: string; defaultValue: number }[]; items: { description: string; qty: number; qtyFormula?: string; unit: Unit; unitCost: number; unitPrice: number; taxable: boolean; priceBookItemId?: string }[] };

export function AddItemSheet({ open, onOpenChange, onAdd, onTakeoff, m, defaultMarkupBps }: { open: boolean; onOpenChange: (o: boolean) => void; onAdd: (lines: BLine[], focusNew?: boolean) => void; onTakeoff?: () => void; m: (n: number) => string; defaultMarkupBps: number }) {
  const [q, setQ] = useState("");
  const [asm, setAsm] = useState<Asm | null>(null);
  const [vars, setVars] = useState<Record<string, string>>({});
  const dq = useDebounced(q);
  const { data, isLoading } = useQuery({
    queryKey: ["price-book-search", dq],
    queryFn: () => getJson<{ items: PBItem[]; assemblies: Asm[] }>(`/api/price-book?q=${encodeURIComponent(dq)}`),
    enabled: open,
  });

  const base = { optional: false, selected: false, photoUrls: [] as string[] };
  const addItem = (i: PBItem) => onAdd([{ ...base, _id: newId(), description: i.name, qty: 1, unit: i.unit, unitCost: i.unitCost, unitPrice: i.unitPrice, markupBps: i.markupBps, taxable: i.taxable, priceBookItemId: i.id, notes: i.description ?? undefined }]);
  const addCustom = () => onAdd([{ ...base, _id: newId(), description: q.trim(), qty: 1, unit: "ea", unitCost: 0, unitPrice: 0, markupBps: defaultMarkupBps, taxable: true }], true);
  const insertAssembly = (a: Asm) => {
    const values = Object.fromEntries(a.variables.map((v) => [v.key, Number(vars[v.key] ?? v.defaultValue)]));
    onAdd(a.items.map((it) => {
      const qty = it.qtyFormula ? tryFormula(it.qtyFormula, values) ?? it.qty : it.qty;
      return { ...base, _id: newId(), description: it.description, qty: Math.round(qty * 100) / 100, unit: it.unit, unitCost: it.unitCost, unitPrice: it.unitPrice, markupBps: markupFromPrice(it.unitCost, it.unitPrice), taxable: it.taxable, priceBookItemId: it.priceBookItemId };
    }));
    setAsm(null);
  };

  return (
    <Sheet open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setQ(""); setAsm(null); } }}>
      <SheetContent side="bottom" className="mx-auto flex h-[85dvh] max-w-2xl flex-col rounded-t-xl">
        <SheetHeader><SheetTitle>{asm ? asm.name : "Add item"}</SheetTitle></SheetHeader>
        {asm ? (
          <div className="space-y-4 overflow-y-auto px-4 pb-6">
            {asm.variables.length === 0 && <p className="text-sm text-muted-foreground">Inserts {asm.items.length} lines.</p>}
            {asm.variables.map((v) => (
              <div key={v.key} className="space-y-1.5">
                <Label htmlFor={`v-${v.key}`}>{v.label}</Label>
                <Input id={`v-${v.key}`} inputMode="decimal" defaultValue={v.defaultValue} onChange={(e) => setVars({ ...vars, [v.key]: e.target.value })} />
              </div>
            ))}
            <ul className="divide-y rounded-lg border text-sm">{asm.items.map((it, i) => <li key={i} className="px-3 py-2">{it.description} <span className="text-muted-foreground">({it.qtyFormula ?? it.qty} {UNIT_LABEL[it.unit]})</span></li>)}</ul>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setAsm(null)} className="flex-1">Back</Button>
              <Button onClick={() => insertAssembly(asm)} className="flex-1">Insert {asm.items.length} lines</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative px-4">
              <Search className="pointer-events-none absolute top-3.5 left-7 size-4 text-muted-foreground" />
              <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your price book" className="pl-9" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
              {onTakeoff && (
                <button onClick={onTakeoff} className="mt-3 flex w-full items-center gap-3 rounded-lg border border-primary/30 bg-primary-soft px-3 py-3 text-left transition-colors hover:border-primary">
                  <Calculator className="size-5 text-primary" />
                  <span><span className="block font-medium">Electrical takeoff</span><span className="text-sm text-muted-foreground">Count devices and let wire, boxes, breakers and labor follow</span></span>
                </button>
              )}
              <button onClick={addCustom} className="mt-3 flex w-full items-center gap-3 rounded-lg border border-dashed px-3 py-3 text-left hover:border-primary">
                <PenLine className="size-5 text-primary" />
                <span><span className="block font-medium">{q.trim() ? `Add "${q.trim()}" as a custom line` : "Custom line"}</span><span className="text-sm text-muted-foreground">Type your own description and price</span></span>
              </button>
              {isLoading && <div className="mt-3 space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>}
              {!!data?.assemblies.length && (
                <>
                  <h3 className="mt-5 mb-1 text-xs font-medium text-muted-foreground">Assemblies</h3>
                  <ul className="divide-y rounded-lg border">
                    {data.assemblies.map((a) => (
                      <li key={a.id}><button onClick={() => (a.variables.length ? setAsm(a) : insertAssembly(a))} className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-muted/50 active:bg-muted"><Boxes className="size-4 text-muted-foreground" /><span className="flex-1 font-medium">{a.name}</span><span className="text-sm text-muted-foreground">{a.items.length} lines</span></button></li>
                    ))}
                  </ul>
                </>
              )}
              {!!data?.items.length && (
                <>
                  <h3 className="mt-5 mb-1 text-xs font-medium text-muted-foreground">Price book</h3>
                  <ul className="divide-y rounded-lg border">
                    {data.items.map((i) => (
                      <li key={i.id}>
                        <button onClick={() => addItem(i)} className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-muted/50 active:bg-muted">
                          <span className="min-w-0"><span className="block truncate font-medium">{i.name}</span><span className="text-sm text-muted-foreground">{i.category ?? "Item"} · per {UNIT_LABEL[i.unit]}</span></span>
                          <span className="tabular shrink-0">{m(i.unitPrice)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {data && !data.items.length && !data.assemblies.length && q && <p className="mt-4 text-sm text-muted-foreground">Nothing in your price book matches. Add it as a custom line above.</p>}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
