"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Boxes, Copy, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MoneyInput, currencySymbol } from "@/components/MoneyInput";
import { formatMoney } from "@/lib/money";
import { tryFormula } from "@/lib/money/formula";
import { TRADES, UNITS, type Trade, type Unit } from "@/lib/constants";
import { newId } from "@/components/quote/types";
import { deleteAssemblyAction, duplicateAssemblyAction, saveAssemblyAction } from "./actions";

type AVar = { key: string; label: string; defaultValue: number };
type AItem = { _id?: string; description: string; qty: number; qtyFormula?: string | null; unit: Unit; unitCost: number; unitPrice: number; taxable: boolean; priceBookItemId?: string };
export type AssemblyView = { _id: string; name: string; trade?: Trade | null; variables: AVar[]; items: AItem[] };
type Form = Omit<AssemblyView, "_id"> & { _id?: string };

const blankItem = (): AItem => ({ _id: newId(), description: "", qty: 1, qtyFormula: "1", unit: "ea", unitCost: 0, unitPrice: 0, taxable: true });
const blank = (): Form => ({ name: "", trade: undefined, variables: [], items: [blankItem()] });
const varsOf = (v: AVar[]) => Object.fromEntries(v.map((x) => [x.key, x.defaultValue]));

export function AssembliesClient({ assemblies, currency, locale, canEdit, canDelete }: {
  assemblies: AssemblyView[]; currency: string; locale: string; canEdit: boolean; canDelete: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Form | null>(null);
  const [pending, start] = useTransition();
  const sym = currencySymbol(currency, locale);
  const m = (n: number) => formatMoney(n, currency, locale);

  const open = (a: AssemblyView) => setEditing({ ...JSON.parse(JSON.stringify(a)), items: a.items.map((i) => ({ ...i, _id: i._id ?? newId(), qtyFormula: i.qtyFormula ?? String(i.qty) })) });
  const setItem = (i: number, p: Partial<AItem>) => editing && setEditing({ ...editing, items: editing.items.map((x, n) => (n === i ? { ...x, ...p } : x)) });

  const save = () => editing && start(async () => {
    const payload = {
      ...editing,
      trade: editing.trade || undefined,
      variables: editing.variables.map((v) => ({ ...v, key: v.key.trim(), label: v.label.trim() })),
      items: editing.items.map((i) => ({
        description: i.description.trim(), qty: i.qty, qtyFormula: i.qtyFormula?.trim() || undefined, unit: i.unit,
        unitCost: i.unitCost, unitPrice: i.unitPrice, taxable: i.taxable, priceBookItemId: i.priceBookItemId,
      })).filter((i) => i.description),
    };
    if (!payload.name.trim()) return void toast.error("Name the assembly.");
    if (!payload.items.length) return void toast.error("Add at least one line to the assembly.");
    const res = await saveAssemblyAction(editing._id ?? null, payload);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Assembly saved");
    setEditing(null);
    router.refresh();
  });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canEdit && <Button onClick={() => setEditing(blank())}><Plus /> New assembly</Button>}
        <p className="flex h-11 items-center text-sm text-muted-foreground">{assemblies.length} assembl{assemblies.length === 1 ? "y" : "ies"}</p>
      </div>

      {assemblies.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <Boxes className="mb-3 size-8 text-muted-foreground" />
          <h2 className="font-medium">No assemblies yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">A bundle of lines you quote together — a panel upgrade, a receptacle circuit, a lighting run.</p>
          {canEdit && <Button className="mt-5" onClick={() => setEditing(blank())}><Plus /> New assembly</Button>}
        </div>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {assemblies.map((a) => (
            <li key={a._id} className="flex items-center gap-1 pr-2">
              <button onClick={() => open(a)} className="min-w-0 flex-1 px-4 py-3.5 text-left transition-colors hover:bg-muted/50 active:bg-muted">
                <p className="truncate font-medium">{a.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {a.items.length} line{a.items.length === 1 ? "" : "s"}
                  {a.variables?.length ? ` · asks for ${a.variables.map((v) => v.label.toLowerCase()).join(", ")}` : ""}
                  {a.trade ? ` · ${a.trade}` : ""}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
          <SheetHeader><SheetTitle>{editing?._id ? "Edit assembly" : "New assembly"}</SheetTitle></SheetHeader>
          {editing && (
            <fieldset disabled={!canEdit} className="space-y-4 px-4 pb-6">
              <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
                <div className="space-y-1.5"><Label htmlFor="as-name">Name</Label><Input id="as-name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. 200A panel upgrade" /></div>
                <div className="space-y-1.5"><Label htmlFor="as-trade">Trade</Label>
                  <select id="as-trade" value={editing.trade ?? ""} onChange={(e) => setEditing({ ...editing, trade: (e.target.value || undefined) as Trade | undefined })} className="h-11 w-full rounded-lg border bg-card px-3">
                    <option value="">Any trade</option>{TRADES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
                  </select>
                </div>
              </div>

              <section className="rounded-xl border">
                <div className="flex items-center justify-between border-b px-3 py-2">
                  <div><h2 className="text-sm font-medium">Variables</h2><p className="text-xs text-muted-foreground">Optional. Use them in a quantity, like <code>length * width</code>.</p></div>
                  <Button variant="ghost" size="sm" disabled={editing.variables.length >= 6} onClick={() => setEditing({ ...editing, variables: [...editing.variables, { key: `v${editing.variables.length + 1}`, label: `Value ${editing.variables.length + 1}`, defaultValue: 0 }] })}><Plus /> Add</Button>
                </div>
                {editing.variables.length === 0 ? <p className="px-3 py-3 text-sm text-muted-foreground">No variables. Quantities are fixed numbers.</p> : (
                  <ul className="divide-y">
                    {editing.variables.map((v, i) => (
                      <li key={i} className="grid grid-cols-2 items-end gap-2 p-3 sm:grid-cols-[1fr_110px_100px_44px]">
                        <div className="space-y-1"><Label className="text-xs text-muted-foreground">Label</Label><Input aria-label="Variable label" value={v.label} onChange={(e) => setEditing({ ...editing, variables: editing.variables.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)) })} /></div>
                        <div className="space-y-1"><Label className="text-xs text-muted-foreground">In formulas</Label><Input aria-label="Variable key" value={v.key} className="font-mono text-sm" onChange={(e) => setEditing({ ...editing, variables: editing.variables.map((x, n) => (n === i ? { ...x, key: e.target.value } : x)) })} /></div>
                        <div className="space-y-1"><Label className="text-xs text-muted-foreground">Default</Label><Input aria-label="Variable default" inputMode="decimal" className="text-right tabular" value={v.defaultValue} onChange={(e) => setEditing({ ...editing, variables: editing.variables.map((x, n) => (n === i ? { ...x, defaultValue: Number(e.target.value) || 0 } : x)) })} /></div>
                        <Button variant="ghost" size="icon" aria-label="Delete variable" onClick={() => setEditing({ ...editing, variables: editing.variables.filter((_, n) => n !== i) })}><Trash2 className="size-4" /></Button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="overflow-hidden rounded-xl border">
                <h2 className="border-b px-3 py-2 text-sm font-medium">Lines</h2>
                <ul className="divide-y">
                  {editing.items.map((l, i) => {
                    const qty = l.qtyFormula ? (tryFormula(l.qtyFormula, varsOf(editing.variables)) ?? 0) : l.qty;
                    return (
                      <li key={l._id ?? i} className="space-y-2 p-3">
                        <div className="flex gap-2">
                          <Input aria-label="Line description" value={l.description} placeholder="What the line is" onChange={(e) => setItem(i, { description: e.target.value })} />
                          <Button variant="ghost" size="icon" aria-label="Delete line" onClick={() => setEditing({ ...editing, items: editing.items.filter((_, n) => n !== i) })}><Trash2 className="size-4" /></Button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div className="space-y-1"><Label className="text-xs text-muted-foreground">Quantity</Label><Input aria-label="Quantity or formula" value={l.qtyFormula ?? String(l.qty)} className="font-mono text-sm" onChange={(e) => { const text = e.target.value; const calc = tryFormula(text, varsOf(editing.variables)); setItem(i, { qtyFormula: text, qty: calc ?? 0 }); }} placeholder="1 or length*width" /></div>
                          <div className="space-y-1"><Label className="text-xs text-muted-foreground">Unit</Label>
                            <select aria-label="Unit" value={l.unit} onChange={(e) => setItem(i, { unit: e.target.value as Unit })} className="h-11 w-full rounded-lg border bg-card px-2">
                              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                            </select>
                          </div>
                          <div className="space-y-1"><Label className="text-xs text-muted-foreground">Cost</Label><MoneyInput prefix={sym} value={l.unitCost} onChange={(v) => setItem(i, { unitCost: v })} /></div>
                          <div className="space-y-1"><Label className="text-xs text-muted-foreground">Price</Label><MoneyInput prefix={sym} value={l.unitPrice} onChange={(v) => setItem(i, { unitPrice: v })} /></div>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-sm">
                          <label className="flex items-center gap-2"><Switch checked={l.taxable} onCheckedChange={(v) => setItem(i, { taxable: v })} aria-label="Taxable" /> Taxable</label>
                          <span className="tabular ml-auto text-xs text-muted-foreground">{l.qtyFormula && l.qtyFormula !== String(l.qty) ? `${l.qtyFormula} = ${qty}` : qty} × {m(l.unitPrice)} = {m(Math.round(qty * l.unitPrice))}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <button onClick={() => setEditing({ ...editing, items: [...editing.items, blankItem()] })} className="flex h-11 w-full items-center justify-center gap-2 border-t text-sm font-medium text-primary hover:bg-primary-soft"><Plus /> Add line</button>
              </section>

              {canEdit && (
                <div className="flex flex-wrap gap-2 border-t pt-4">
                  <Button onClick={save} pending={pending} className="flex-1 sm:flex-none">Save assembly</Button>
                  {editing._id && <Button variant="outline" disabled={pending} onClick={() => start(async () => { const r = await duplicateAssemblyAction(editing._id!); if (!r.ok) return void toast.error(r.error); toast.success("Assembly duplicated"); setEditing(null); router.refresh(); })}><Copy /> Duplicate</Button>}
                  {editing._id && canDelete && (
                    <Button variant="destructive" disabled={pending} className="sm:ml-auto" onClick={() => confirm(`Delete "${editing.name}"? Quotes already built from it are not affected.`) && start(async () => {
                      const r = await deleteAssemblyAction(editing._id!);
                      if (!r.ok) return void toast.error(r.error);
                      toast.success("Assembly deleted"); setEditing(null); router.refresh();
                    })}><Trash2 /> Delete</Button>
                  )}
                </div>
              )}
            </fieldset>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
