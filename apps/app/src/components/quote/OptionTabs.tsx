"use client";
import { CheckCircle2, Layers, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Tab = { _id: string; name: string; total: number };

export const MAX_OPTIONS = 4;

/** Good / better / best: switch between options, rename the active one, add or remove options. */
export function OptionTabs({ options, active, acceptedId, m, onSelect, onAdd, onRename, onRemove }: {
  options: Tab[]; active: number; acceptedId: string | null; m: (n: number) => string;
  onSelect: (i: number) => void; onAdd: () => void; onRename: (name: string) => void; onRemove: (i: number) => void;
}) {
  if (options.length === 0) {
    return (
      <button onClick={onAdd} className="pressable flex min-h-12 w-full items-center gap-3 rounded-xl border border-dashed bg-card px-4 text-left text-sm hover:border-primary">
        <Layers className="size-4 text-muted-foreground" />
        <span className="flex-1"><span className="font-medium">Offer options</span> <span className="text-muted-foreground">Let the customer pick good, better or best</span></span>
        <Plus className="size-4 text-primary" />
      </button>
    );
  }
  const current = options[active];
  return (
    <section className="rounded-xl border bg-card p-2" aria-label="Quote options">
      <div role="tablist" className="flex gap-1 overflow-x-auto">
        {options.map((o, i) => (
          <button key={o._id} role="tab" aria-selected={i === active} onClick={() => onSelect(i)}
            className={cn("flex min-h-12 min-w-28 flex-1 flex-col items-start justify-center rounded-lg px-3 text-left transition-colors", i === active ? "bg-primary-soft text-primary" : "hover:bg-muted")}>
            <span className="flex items-center gap-1 text-sm font-medium">{o.name || "Untitled"}{acceptedId === o._id && <CheckCircle2 className="size-3.5 text-success" aria-label="accepted" />}</span>
            <span className={cn("tabular text-xs", i === active ? "text-primary/80" : "text-muted-foreground")}>{m(o.total)}</span>
          </button>
        ))}
        {options.length < MAX_OPTIONS && (
          <button onClick={onAdd} aria-label="Add option (copies the current one)" className="flex min-h-12 w-12 shrink-0 items-center justify-center rounded-lg text-primary transition-colors hover:bg-muted"><Plus className="size-4" /></button>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2 border-t pt-2">
        <Input aria-label="Option name" value={current.name} maxLength={60} onChange={(e) => onRename(e.target.value)} className="h-10 flex-1" />
        <Button variant="ghost" size="icon" aria-label={`Remove ${current.name || "option"}`} onClick={() => onRemove(active)}><Trash2 /></Button>
      </div>
      <p className="px-1 pt-2 text-xs text-muted-foreground">Each option has its own lines. Tax, discount and deposit apply to all of them. The customer accepts one.</p>
    </section>
  );
}
