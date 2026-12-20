"use client";
import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { toast } from "sonner";
import { Camera, ChevronDown, Copy, GripVertical, Minus, Plus, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { MoneyInput } from "@/components/MoneyInput";
import { useUpload } from "@/hooks/useUpload";
import { tryFormula } from "@/lib/money/formula";
import { lineTotal, markupFromPrice, priceFromMarkup } from "@/lib/money/totals";
import { UNITS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { UNIT_LABEL, type BLine } from "./types";

type Props = { line: BLine; sym: string; m: (n: number) => string; onChange: (patch: Partial<BLine>) => void; onDuplicate: () => void; onRemove: () => void; autoOpen?: boolean };

export function LineItemRow({ line, sym, m, onChange, onDuplicate, onRemove, autoOpen }: Props) {
  const [open, setOpen] = useState(!!autoOpen);
  const [qtyText, setQtyText] = useState(line.qtyFormula ?? String(line.qty));
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: line._id });
  const { upload, uploading } = useUpload("photo");
  // Patches merge into the latest line state, so an upload finishing late can't overwrite edits made meanwhile.
  const set = (patch: Partial<BLine>) => onChange(patch);

  const commitQty = (text: string) => {
    const v = tryFormula(text);
    if (v === null) { toast.error("Quantity: use numbers and + - * / ( )"); setQtyText(line.qtyFormula ?? String(line.qty)); return; }
    const isFormula = /[+\-*/x×()]/.test(text.replace(/^-/, ""));
    set({ qty: v, qtyFormula: isFormula ? text : undefined });
    setQtyText(isFormula ? text : String(v));
  };
  const step = (d: number) => { const q = Math.max(0, Math.round((line.qty + d) * 100) / 100); set({ qty: q, qtyFormula: undefined }); setQtyText(String(q)); };
  const fmtQty = Number(line.qty.toFixed(2));

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("bg-card", isDragging && "relative z-10 opacity-80")}>
      <div className="flex items-stretch">
        <button {...attributes} {...listeners} aria-label="Drag to reorder" className="flex w-9 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground active:cursor-grabbing"><GripVertical className="size-4" /></button>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 pr-3 text-left">
          <div className="min-w-0 flex-1">
            <p className={cn("truncate font-medium", !line.description && "text-muted-foreground")}>{line.description || "Untitled item"}</p>
            <p className="tabular truncate text-sm text-muted-foreground">
              {fmtQty} {UNIT_LABEL[line.unit]} × {m(line.unitPrice)}
              {line.optional && <span className="ml-2 rounded bg-primary-soft px-1.5 text-xs text-primary">optional</span>}
              {!line.taxable && <span className="ml-2 text-xs">no tax</span>}
              {line.photoUrls.length > 0 && <span className="ml-2 text-xs">{line.photoUrls.length} photo{line.photoUrls.length > 1 ? "s" : ""}</span>}
            </p>
          </div>
          <span className={cn("tabular shrink-0 font-medium", line.optional && "text-muted-foreground")}>{m(lineTotal(line))}</span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
      </div>

      {open && (
        <div className="space-y-3 border-t bg-background/60 px-3 py-3 sm:pl-9">
          <div className="space-y-1.5">
            <Label htmlFor={`d-${line._id}`}>Description</Label>
            <Input id={`d-${line._id}`} value={line.description} onChange={(e) => set({ description: e.target.value })} autoFocus={autoOpen && !line.description} />
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`q-${line._id}`}>Quantity <span className="font-normal text-muted-foreground">(try 12*10)</span></Label>
              <div className="flex">
                <button type="button" onClick={() => step(-1)} aria-label="Decrease quantity" className="flex size-11 shrink-0 items-center justify-center rounded-l-lg border border-r-0 bg-card"><Minus className="size-4" /></button>
                <Input id={`q-${line._id}`} inputMode="text" value={qtyText} onChange={(e) => setQtyText(e.target.value)} onBlur={(e) => commitQty(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onFocus={(e) => e.currentTarget.select()} className="tabular rounded-none text-center" />
                <button type="button" onClick={() => step(1)} aria-label="Increase quantity" className="flex size-11 shrink-0 items-center justify-center rounded-r-lg border border-l-0 bg-card"><Plus className="size-4" /></button>
              </div>
              {line.qtyFormula && <p className="text-xs text-muted-foreground">= {fmtQty}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`u-${line._id}`}>Unit</Label>
              <select id={`u-${line._id}`} value={line.unit} onChange={(e) => set({ unit: e.target.value as BLine["unit"] })} className="h-11 rounded-lg border bg-card px-2">
                {UNITS.map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5"><Label>Cost</Label><MoneyInput prefix={sym} value={line.unitCost} onChange={(c) => set({ unitCost: c, unitPrice: priceFromMarkup(c, line.markupBps) })} /></div>
            <div className="space-y-1.5">
              <Label htmlFor={`mk-${line._id}`}>Markup %</Label>
              <Input id={`mk-${line._id}`} inputMode="decimal" className="tabular text-right" defaultValue={line.markupBps / 100} key={line.markupBps}
                onBlur={(e) => { const bps = Math.round(Number(e.target.value || 0) * 100); if (Number.isFinite(bps)) set({ markupBps: bps, unitPrice: priceFromMarkup(line.unitCost, bps) }); }} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
            </div>
            <div className="space-y-1.5"><Label>Price</Label><MoneyInput prefix={sym} value={line.unitPrice} onChange={(p) => set({ unitPrice: p, markupBps: markupFromPrice(line.unitCost, p) })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex h-11 items-center justify-between rounded-lg border bg-card px-3 text-sm">Taxable <Switch checked={line.taxable} onCheckedChange={(v) => set({ taxable: v })} /></label>
            <label className="flex h-11 items-center justify-between rounded-lg border bg-card px-3 text-sm">Optional add-on <Switch checked={line.optional} onCheckedChange={(v) => set({ optional: v, selected: false })} /></label>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`n-${line._id}`}>Note for customer</Label>
            <Input id={`n-${line._id}`} value={line.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. includes haul-away" />
          </div>
          {line.photoUrls.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {line.photoUrls.map((u) => (
                <div key={u} className="relative">
                  <img src={u} alt="" className="size-16 rounded-lg border object-cover" />
                  <button onClick={() => set({ photoUrls: line.photoUrls.filter((x) => x !== u) })} aria-label="Remove photo" className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-foreground text-background"><X className="size-3" /></button>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 text-sm">
              <Camera className="size-4" /> {uploading ? "Uploading…" : "Add photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" disabled={uploading || line.photoUrls.length >= 10}
                onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { set({ photoUrls: [...line.photoUrls, await upload(f)] }); } catch (err) { toast.error((err as Error).message); } }} />
            </label>
            <button onClick={onDuplicate} className="inline-flex h-10 items-center gap-2 rounded-lg border bg-card px-3 text-sm"><Copy className="size-4" /> Duplicate</button>
            <button onClick={onRemove} className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm text-destructive hover:bg-destructive/10"><Trash2 className="size-4" /> Remove</button>
          </div>
        </div>
      )}
    </li>
  );
}
