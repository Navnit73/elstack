"use client";
import { getJson } from "@/lib/http";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, User } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import dynamic from "next/dynamic";
// The form (react-hook-form + zod) only loads when the sheet opens, keeping it out of this page's first load.
const CustomerForm = dynamic(() => import("@/components/CustomerForm").then((m) => m.CustomerForm), { loading: () => <div className="h-72" aria-busy /> });
import { useDebounced } from "@/hooks/useDebounced";
import type { BCustomer } from "./types";

export function CustomerPicker({ customer, onPick }: { customer: BCustomer; onPick: (c: NonNullable<BCustomer>) => void }) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState("");
  const dq = useDebounced(q);
  const { data } = useQuery({
    queryKey: ["customers", dq],
    queryFn: () => getJson<NonNullable<BCustomer>[]>(`/api/customers?q=${encodeURIComponent(dq)}`),
    enabled: open && !creating,
  });
  const pick = (c: NonNullable<BCustomer>) => { onPick(c); setOpen(false); setCreating(false); setQ(""); };

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-xl border bg-card px-4 py-2 text-left hover:border-primary">
        <User className="size-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-muted-foreground">Customer</span>
          <span className={customer ? "block truncate font-medium" : "block font-medium text-primary"}>{customer?.name ?? "Add customer"}</span>
        </span>
        {customer?.email && <span className="hidden truncate text-sm text-muted-foreground sm:block">{customer.email}</span>}
      </button>
      <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (!o) setCreating(false); }}>
        <SheetContent side="bottom" className="mx-auto flex h-[85dvh] max-w-2xl flex-col rounded-t-xl">
          <SheetHeader><SheetTitle>{creating ? "New customer" : "Choose customer"}</SheetTitle></SheetHeader>
          {creating ? (
            <div className="min-h-0 overflow-y-auto px-4 pb-6"><CustomerForm defaults={{ name: q }} submitLabel="Save and use" onSaved={(c) => pick(c)} /></div>
          ) : (
            <>
              <div className="relative px-4">
                <Search className="pointer-events-none absolute top-3.5 left-7 size-4 text-muted-foreground" />
                <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers" className="pl-9" />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
                <button onClick={() => setCreating(true)} className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-lg border border-dashed px-3 text-left font-medium text-primary hover:border-primary"><Plus className="size-4" /> {q ? `Create "${q}"` : "New customer"}</button>
                <ul className="mt-3 divide-y rounded-lg border">
                  {data?.map((c) => (
                    <li key={c.id}><button onClick={() => pick(c)} className="flex min-h-14 w-full flex-col justify-center px-3 py-2 text-left transition-colors hover:bg-muted/50 active:bg-muted"><span className="font-medium">{c.name}</span><span className="text-sm text-muted-foreground">{[c.phone, c.email].filter(Boolean).join(" · ")}</span></button></li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
