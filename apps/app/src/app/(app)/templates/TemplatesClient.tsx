"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, FilePlus2, LayoutTemplate, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { MoneyInput, currencySymbol } from "@/components/MoneyInput";
import { formatMoney } from "@/lib/money";
import { markupFromPrice } from "@/lib/money/totals";
import { TRADES, UNITS, type Trade, type Unit } from "@/lib/constants";
import { newQuoteAction } from "@/app/(app)/quotes/actions";
import { newId } from "@/components/quote/types";
import { deleteTemplateAction, duplicateTemplateAction, saveTemplateAction } from "./actions";

type TLine = { _id?: string; description: string; qty: number; unit: Unit; unitCost: number; unitPrice: number; taxable: boolean; optional: boolean; notes?: string | null };
type TSection = { _id?: string; title: string; items: TLine[] };
type Template = {
  _id: string; name: string; trade?: Trade | null; layout: "classic" | "modern" | "compact";
  intro?: string | null; terms?: string | null; exclusions?: string | null; warranty?: string | null; sections: TSection[];
};
export type TemplateView = Template;
type Form = Omit<Template, "_id"> & { _id?: string };

const blankLine = (): TLine => ({ _id: newId(), description: "", qty: 1, unit: "ea", unitCost: 0, unitPrice: 0, taxable: true, optional: false });
const blank = (layout: Form["layout"]): Form => ({
  name: "", trade: undefined, layout, intro: "", terms: "", exclusions: "", warranty: "",
  sections: [{ _id: newId(), title: "Scope of work", items: [blankLine()] }],
});

export function TemplatesClient({ templates, currency, locale, defaultLayout, canEdit, canDelete }: {
  templates: Template[]; currency: string; locale: string; defaultLayout: Form["layout"]; canEdit: boolean; canDelete: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Form | null>(null);
  const [pending, start] = useTransition();
  const sym = currencySymbol(currency, locale);
  const m = (n: number) => formatMoney(n, currency, locale);
  const lines = (t: Template) => t.sections.reduce((n, s) => n + s.items.length, 0);

  const open = (t: Template) => setEditing({ ...JSON.parse(JSON.stringify(t)) });
  const save = () => editing && start(async () => {
    const payload = {
      ...editing,
      trade: editing.trade || undefined,
      sections: editing.sections.map((s) => ({
        title: s.title.trim() || "Scope of work",
        items: s.items.map((i) => ({
          description: i.description.trim(), qty: i.qty, unit: i.unit, unitCost: i.unitCost, unitPrice: i.unitPrice,
          markupBps: markupFromPrice(i.unitCost, i.unitPrice), taxable: i.taxable, optional: i.optional, notes: i.notes?.trim() || undefined,
        })).filter((i) => i.description),
      })),
    };
    if (!payload.name.trim()) return void toast.error("Name the template.");
    if (!payload.sections.some((s) => s.items.length)) return void toast.error("Add at least one line to the template.");
    const res = await saveTemplateAction(editing._id ?? null, payload);
    if (!res.ok) return void toast.error(res.error);
    toast.success("Template saved");
    setEditing(null);
    router.refresh();
  });

  const use = (id: string) => start(async () => {
    const res = await newQuoteAction({ templateId: id });
    if (res && !res.ok) toast.error(res.error);
  });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canEdit && <Button onClick={() => setEditing(blank(defaultLayout))}><Plus /> New template</Button>}
        <p className="flex h-11 items-center text-sm text-muted-foreground">{templates.length} template{templates.length === 1 ? "" : "s"}</p>
      </div>

      {templates.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <LayoutTemplate className="mb-3 size-8 text-muted-foreground" />
          <h2 className="font-medium">No templates yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">Save the scope you quote often, then start new quotes from it in one tap.</p>
          {canEdit && <Button className="mt-5" onClick={() => setEditing(blank(defaultLayout))}><Plus /> New template</Button>}
        </div>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {templates.map((t) => (
            <li key={t._id} className="flex items-center gap-1 pr-2">
              <button onClick={() => open(t)} className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50 active:bg-muted">
                <div className="min-w-0">
                  <p className="truncate font-medium">{t.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {[t.trade ? t.trade : "Any trade", `${lines(t)} line${lines(t) === 1 ? "" : "s"}`, t.sections.map((s) => s.title).join(" · ")].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </button>
              {canEdit && <Button variant="ghost" size="icon" aria-label={`Start a quote from ${t.name}`} title="Start a quote from this template" disabled={pending} onClick={() => use(t._id)}>
                <FilePlus2 className="size-4" />
              </Button>}
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
          <SheetHeader><SheetTitle>{editing?._id ? "Edit template" : "New template"}</SheetTitle></SheetHeader>
          {editing && (
            <fieldset disabled={!canEdit} className="space-y-4 px-4 pb-6">
              <div className="grid gap-3 sm:grid-cols-[1fr_150px_150px]">
                <div className="space-y-1.5"><Label htmlFor="tp-name">Template name</Label><Input id="tp-name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. 200A service upgrade — standard" /></div>
                <div className="space-y-1.5"><Label htmlFor="tp-trade">Trade</Label>
                  <select id="tp-trade" value={editing.trade ?? ""} onChange={(e) => setEditing({ ...editing, trade: (e.target.value || undefined) as Trade | undefined })} className="h-11 w-full rounded-lg border bg-card px-3">
                    <option value="">Any trade</option>{TRADES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5"><Label htmlFor="tp-layout">PDF layout</Label>
                  <select id="tp-layout" value={editing.layout} onChange={(e) => setEditing({ ...editing, layout: e.target.value as Form["layout"] })} className="h-11 w-full rounded-lg border bg-card px-3">
                    <option value="classic">Classic</option><option value="modern">Modern</option><option value="compact">Compact</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                {editing.sections.map((s, si) => (
                  <section key={s._id ?? si} className="overflow-hidden rounded-xl border">
                    <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-2">
                      <Input aria-label="Section title" value={s.title} onChange={(e) => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, title: e.target.value } : x)) })} className="h-9 border-transparent bg-transparent font-medium shadow-none" />
                      <Button variant="ghost" size="icon" aria-label="Delete section" disabled={editing.sections.length === 1} onClick={() => setEditing({ ...editing, sections: editing.sections.filter((_, i) => i !== si) })}><Trash2 className="size-4" /></Button>
                    </div>
                    <ul className="divide-y">
                      {s.items.map((l, li) => (
                        <li key={l._id ?? li} className="space-y-2 p-3">
                          <div className="flex gap-2">
                            <Input aria-label="Line description" value={l.description} placeholder="What you're quoting" onChange={(e) => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: x.items.map((y, j) => (j === li ? { ...y, description: e.target.value } : y)) } : x)) })} />
                            <Button variant="ghost" size="icon" aria-label="Delete line" onClick={() => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: x.items.filter((_, j) => j !== li) } : x)) })}><Trash2 className="size-4" /></Button>
                          </div>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Qty</Label><Input inputMode="decimal" className="text-right tabular" value={l.qty} onChange={(e) => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: x.items.map((y, j) => (j === li ? { ...y, qty: Number(e.target.value) || 0 } : y)) } : x)) })} /></div>
                            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Unit</Label>
                              <select aria-label="Unit" value={l.unit} onChange={(e) => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: x.items.map((y, j) => (j === li ? { ...y, unit: e.target.value as Unit } : y)) } : x)) })} className="h-11 w-full rounded-lg border bg-card px-2">
                                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                              </select>
                            </div>
                            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Cost</Label><MoneyInput prefix={sym} value={l.unitCost} onChange={(v) => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: x.items.map((y, j) => (j === li ? { ...y, unitCost: v } : y)) } : x)) })} /></div>
                            <div className="space-y-1"><Label className="text-xs text-muted-foreground">Price</Label><MoneyInput prefix={sym} value={l.unitPrice} onChange={(v) => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: x.items.map((y, j) => (j === li ? { ...y, unitPrice: v } : y)) } : x)) })} /></div>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-sm">
                            <label className="flex items-center gap-2"><Switch checked={l.taxable} onCheckedChange={(v) => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: x.items.map((y, j) => (j === li ? { ...y, taxable: v } : y)) } : x)) })} aria-label="Taxable" /> Taxable</label>
                            <label className="flex items-center gap-2"><Switch checked={l.optional} onCheckedChange={(v) => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: x.items.map((y, j) => (j === li ? { ...y, optional: v } : y)) } : x)) })} aria-label="Optional add-on" /> Optional add-on</label>
                            <span className="tabular ml-auto text-xs text-muted-foreground">{m(Math.round(l.qty * l.unitPrice))}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <button onClick={() => setEditing({ ...editing, sections: editing.sections.map((x, i) => (i === si ? { ...x, items: [...x.items, blankLine()] } : x)) })} className="flex h-11 w-full items-center justify-center gap-2 border-t text-sm font-medium text-primary hover:bg-primary-soft"><Plus className="size-4" /> Add line</button>
                  </section>
                ))}
                <Button variant="outline" className="w-full" onClick={() => setEditing({ ...editing, sections: [...editing.sections, { _id: newId(), title: "New section", items: [blankLine()] }] })}><Plus /> Add section</Button>
              </div>

              <details className="rounded-xl border bg-card">
                <summary className="flex h-11 cursor-pointer list-none items-center px-4 text-sm font-medium">Intro, terms, exclusions & warranty</summary>
                <div className="space-y-3 border-t p-4">
                  <div className="space-y-1.5"><Label htmlFor="tp-intro">Intro / scope summary</Label><Textarea id="tp-intro" rows={3} value={editing.intro ?? ""} onChange={(e) => setEditing({ ...editing, intro: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label htmlFor="tp-terms">Terms & conditions</Label><Textarea id="tp-terms" rows={4} value={editing.terms ?? ""} onChange={(e) => setEditing({ ...editing, terms: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label htmlFor="tp-exclusions">Not included (exclusions)</Label><Textarea id="tp-exclusions" rows={3} value={editing.exclusions ?? ""} onChange={(e) => setEditing({ ...editing, exclusions: e.target.value })} placeholder="Permits, drywall repair, fixture upgrades, repairs found after opening the wall…" /></div>
                  <div className="space-y-1.5"><Label htmlFor="tp-warranty">Warranty</Label><Textarea id="tp-warranty" rows={3} value={editing.warranty ?? ""} onChange={(e) => setEditing({ ...editing, warranty: e.target.value })} placeholder="Workmanship warranty, manufacturer warranty, what is covered…" /></div>
                </div>
              </details>

              {canEdit && (
                <div className="flex flex-wrap gap-2 border-t pt-4">
                  <Button onClick={save} pending={pending} className="flex-1 sm:flex-none">Save template</Button>
                  {editing._id && (
                    <>
                      <Button variant="outline" disabled={pending} onClick={() => use(editing._id!)}><FilePlus2 /> Start a quote</Button>
                      <Button variant="outline" disabled={pending} onClick={() => start(async () => { const r = await duplicateTemplateAction(editing._id!); if (!r.ok) return void toast.error(r.error); toast.success("Template duplicated"); setEditing(null); router.refresh(); })}><Copy /> Duplicate</Button>
                    </>
                  )}
                  {editing._id && canDelete && (
                    <Button variant="destructive" disabled={pending} className="sm:ml-auto" onClick={() => confirm(`Delete "${editing.name}"? Quotes already created from it are not affected.`) && start(async () => {
                      const r = await deleteTemplateAction(editing._id!);
                      if (!r.ok) return void toast.error(r.error);
                      toast.success("Template deleted"); setEditing(null); router.refresh();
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
