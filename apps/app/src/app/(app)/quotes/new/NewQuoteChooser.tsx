"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Calculator, FilePlus2, LayoutTemplate, Lightbulb, Loader2 } from "lucide-react";
import { newQuoteAction } from "../actions";

export function NewQuoteChooser({ templates, customerId, tutorial }: { templates: { id: string; name: string; lines: number }[]; customerId?: string; tutorial: boolean }) {
  const [pending, start] = useTransition();
  const [choice, setChoice] = useState<string>(); // which card is creating, so only it shows a spinner
  const go = (templateId?: string) => {
    setChoice(templateId ?? "blank");
    start(async () => {
      const res = await newQuoteAction({ templateId, customerId });
      if (res && !res.ok) toast.error(res.error);
    });
  };
  const busy = (id: string) => pending && choice === id;
  const card = "pressable flex items-center rounded-xl border bg-card p-4 text-left hover:border-primary disabled:opacity-60 aria-busy:border-primary aria-busy:opacity-100";
  return (
    <div className="space-y-6">
      {tutorial && (
        <div className="flex gap-3 rounded-xl border border-primary/30 bg-primary-soft p-4 text-sm">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="font-medium">You're set up. Let's build your first quote.</p>
            <p className="mt-1 text-muted-foreground">Start with the electrical takeoff to count devices, or from a template to see a full quote with your starter prices. Change quantities (try typing <code>12*10</code>) and send it.</p>
          </div>
        </div>
      )}
      <Link href={customerId ? `/takeoff?customer=${customerId}` : "/takeoff"} className={`${card} w-full gap-4 border-primary/30 bg-primary-soft`}>
        <span className="flex size-11 items-center justify-center rounded-lg bg-card text-primary"><Calculator className="size-5" /></span>
        <span><span className="block font-medium">Electrical takeoff</span><span className="text-sm text-muted-foreground">Count devices; wire, conduit, boxes, breakers and labor are added for you</span></span>
      </Link>
      <button disabled={pending} aria-busy={busy("blank") || undefined} onClick={() => go()} className={`${card} w-full gap-4`}>
        <span className="flex size-11 items-center justify-center rounded-lg bg-primary-soft text-primary">{busy("blank") ? <Loader2 className="size-5 animate-spin" /> : <FilePlus2 className="size-5" />}</span>
        <span><span className="block font-medium">Blank quote</span><span className="text-sm text-muted-foreground">Add lines from your price book or type your own</span></span>
      </button>
      {templates.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-medium text-muted-foreground">From a template</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {templates.map((t) => (
              <button key={t.id} disabled={pending} aria-busy={busy(t.id) || undefined} onClick={() => go(t.id)} className={`${card} gap-3`}>
                {busy(t.id) ? <Loader2 className="size-5 shrink-0 animate-spin text-primary" /> : <LayoutTemplate className="size-5 shrink-0 text-muted-foreground" />}
                <span><span className="block font-medium">{t.name}</span><span className="text-sm text-muted-foreground">{t.lines} lines</span></span>
              </button>
            ))}
          </div>
        </section>
      )}
      <p className="sr-only" role="status">{pending ? "Creating quote…" : ""}</p>
    </div>
  );
}
