"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import { toast } from "sonner";
import { Download, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MoneyInput, currencySymbol } from "@/components/MoneyInput";
import { formatMoney } from "@/lib/money";
import { markupFromPrice, priceFromMarkup } from "@/lib/money/totals";
import { UNITS } from "@/lib/constants";
import { deletePriceBookItemAction, importPriceBookAction, savePriceBookItemAction } from "./actions";

type Item = { _id: string; name: string; description?: string | null; unit: string; unitCost: number; unitPrice: number; markupBps: number; taxable: boolean; category?: string | null; sku?: string | null; active: boolean };
const blank = (markupBps: number): Omit<Item, "_id"> => ({ name: "", unit: "ea", unitCost: 0, unitPrice: 0, markupBps, taxable: true, active: true, category: "" });

export function PriceBookClient({ items, currency, locale, defaultMarkupBps, canEdit, canDelete }: { items: Item[]; currency: string; locale: string; defaultMarkupBps: number; canEdit: boolean; canDelete: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<(Omit<Item, "_id"> & { _id?: string }) | null>(null);
  const [pending, start] = useTransition();
  const sym = currencySymbol(currency, locale);
  const m = (n: number) => formatMoney(n, currency, locale);

  const save = () => editing && start(async () => {
    const { _id, ...data } = editing;
    const res = await savePriceBookItemAction(_id ?? null, { ...data, category: data.category || undefined, description: data.description || undefined, sku: data.sku || undefined });
    if (!res.ok) return void toast.error(res.error);
    toast.success("Saved");
    setEditing(null);
    router.refresh();
  });

  const onImport = (file: File) =>
    Papa.parse<Record<string, string>>(file, {
      header: true, skipEmptyLines: true, transformHeader: (h) => h.replace(/^\uFEFF/, "").trim(),
      complete: ({ data }) => start(async () => {
        const res = await importPriceBookAction(data);
        if (!res.ok) return void toast.error(res.error);
        toast.success(`Imported ${res.data.imported} items${res.data.skipped ? `, skipped ${res.data.skipped}` : ""}`, { description: res.data.errors.slice(0, 3).join("\n") || undefined });
        router.refresh();
      }),
    });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canEdit && <Button onClick={() => setEditing(blank(defaultMarkupBps))}><Plus /> Add item</Button>}
        {canEdit && <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted">
          <Upload className="size-4" /> Import CSV
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ""; }} />
        </label>}
        <a href="/api/price-book/export" className="inline-flex h-11 items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted"><Download className="size-4" /> Export CSV</a>
      </div>

      {items.length > 0 && (
        <ul className="divide-y rounded-xl border bg-card">
          {items.map((i) => (
            <li key={i._id}>
              <button onClick={() => canEdit && setEditing(i)} disabled={!canEdit} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 active:bg-muted disabled:cursor-default disabled:hover:bg-transparent">
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.name}{!i.active && <span className="ml-2 text-xs text-muted-foreground">(inactive)</span>}</p>
                  <p className="truncate text-sm text-muted-foreground">{[i.category, `per ${i.unit}`, i.taxable ? "taxable" : "non-taxable"].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tabular font-medium">{m(i.unitPrice)}</p>
                  <p className="tabular text-xs text-muted-foreground">cost {m(i.unitCost)} · {Math.round(i.markupBps / 100)}%</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader><SheetTitle>{editing?._id ? "Edit item" : "New item"}</SheetTitle></SheetHeader>
          {editing && (
            <div className="space-y-4 px-4 pb-6">
              <div className="space-y-1.5"><Label htmlFor="pb-name">Name</Label><Input id="pb-name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="pb-desc">Description</Label><Input id="pb-desc" value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label htmlFor="pb-unit">Unit</Label>
                  <select id="pb-unit" value={editing.unit} onChange={(e) => setEditing({ ...editing, unit: e.target.value })} className="h-11 w-full rounded-lg border bg-card px-3">{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
                </div>
                <div className="space-y-1.5"><Label htmlFor="pb-cat">Category</Label><Input id="pb-cat" value={editing.category ?? ""} onChange={(e) => setEditing({ ...editing, category: e.target.value })} /></div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5"><Label>Cost</Label><MoneyInput prefix={sym} value={editing.unitCost} onChange={(c) => setEditing({ ...editing, unitCost: c, unitPrice: priceFromMarkup(c, editing.markupBps) })} /></div>
                <div className="space-y-1.5"><Label htmlFor="pb-mk">Markup %</Label>
                  <Input id="pb-mk" inputMode="decimal" className="text-right tabular" defaultValue={editing.markupBps / 100} key={editing.markupBps}
                    onBlur={(e) => { const bps = Math.round(Number(e.target.value || 0) * 100); if (Number.isFinite(bps)) setEditing({ ...editing, markupBps: bps, unitPrice: priceFromMarkup(editing.unitCost, bps) }); }} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
                </div>
                <div className="space-y-1.5"><Label>Price</Label><MoneyInput prefix={sym} value={editing.unitPrice} onChange={(p) => setEditing({ ...editing, unitPrice: p, markupBps: markupFromPrice(editing.unitCost, p) })} /></div>
              </div>
              <label className="flex h-11 items-center justify-between"><span className="text-sm">Taxable</span><Switch checked={editing.taxable} onCheckedChange={(v) => setEditing({ ...editing, taxable: v })} /></label>
              <label className="flex h-11 items-center justify-between"><span className="text-sm">Active (shows in quote search)</span><Switch checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} /></label>
              <div className="flex gap-2 pt-2">
                {canEdit && <Button onClick={save} pending={pending} disabled={!editing.name.trim()} className="flex-1">Save</Button>}
                {canEdit && canDelete && editing._id && <Button variant="destructive" disabled={pending} onClick={() => confirm("Delete this item?") && start(async () => { const r = await deletePriceBookItemAction(editing._id!); if (!r.ok) toast.error(r.error); else { setEditing(null); router.refresh(); } })}>Delete</Button>}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
