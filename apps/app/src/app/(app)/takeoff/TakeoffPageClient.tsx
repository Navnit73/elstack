"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TakeoffEstimator } from "@/components/electrical/TakeoffEstimator";
import type { TakeoffCatalogItem } from "@/lib/electrical/catalog";
import { createQuoteFromTakeoffAction } from "./actions";

export function TakeoffPageClient({
  catalog, currency, locale, customers, defaultCustomerId,
}: {
  catalog: TakeoffCatalogItem[]; currency: string; locale: string; customers: { id: string; name: string }[]; defaultCustomerId?: string;
}) {
  const [title, setTitle] = useState("");
  const [customerId, setCustomerId] = useState(defaultCustomerId ?? "");
  const [pending, start] = useTransition();

  return (
    <TakeoffEstimator
      catalog={catalog} currency={currency} locale={locale} pending={pending} submitLabel="Create quote from takeoff" stickySubmit={false}
      header={(
        <section className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="takeoff-title">Job title (optional)</Label>
            <Input id="takeoff-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Hartley kitchen rough-in" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="takeoff-customer">Customer (optional)</Label>
            <select id="takeoff-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="h-11 w-full rounded-lg border bg-card px-3">
              <option value="">No customer yet</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">You can change the title, customer, prices and terms after the quote opens in the builder.</p>
        </section>
      )}
      onSubmit={({ rows, wastePct }) => start(async () => {
        const res = await createQuoteFromTakeoffAction({
          rows, wastePct, title: title.trim() || undefined, customerId: customerId || undefined,
        });
        if (res && !res.ok) toast.error(res.error);
      })}
    />
  );
}
