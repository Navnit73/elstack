"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { portalAction, upgradeAction } from "./actions";

type PlanKey = "free" | "pro" | "team";
// Must match the Dodo Payments products and the marketing pricing page.
const PLANS: { key: PlanKey; name: string; price: string; note: string; features: string[] }[] = [
  { key: "free", name: "Free", price: "$0", note: "forever", features: ["10 quotes a month", "Electrical takeoff", "Bid summary & documents", "E-signature", "1 user"] },
  { key: "pro", name: "Pro", price: "$50", note: "per month, 3-day free trial", features: ["Unlimited quotes", "Invoices & receivables", "Automatic follow-ups", "Good / better / best options", "1 user"] },
  { key: "team", name: "Team", price: "$79", note: "per month, 3-day free trial", features: ["Everything in Pro", "Up to 5 users with roles", "Reports", "Integrations: QuickBooks CSV, calendar, webhooks"] },
];

export function BillingPanel({ current, canManage, hasAccount }: { current: PlanKey; canManage: boolean; hasAccount: boolean }) {
  const [busy, start] = useTransition();
  const [act, setAct] = useState("");

  const open = (key: string, fn: () => Promise<{ ok: true; data: string } | { ok: false; error: string }>) => {
    setAct(key);
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error);
      window.location.assign(r.data);
    });
  };

  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => (
          <section key={p.key} className={cn("flex flex-col rounded-xl border bg-card p-5", p.key === current && "border-primary")}>
            <h2 className="font-medium">{p.name}</h2>
            <p className="mt-2"><span className="tabular font-mono text-2xl">{p.price}</span> <span className="text-sm text-muted-foreground">{p.note}</span></p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" />{f}</li>)}
            </ul>
            <div className="mt-5">
              {p.key === current ? (
                <p className="flex h-11 items-center text-sm font-medium text-primary">Current plan</p>
              ) : !canManage ? null : p.key === "free" ? (
                <p className="flex min-h-11 items-center text-sm text-muted-foreground">To move to Free, cancel in Manage billing.</p>
              ) : (
                <Button className="w-full" pending={busy && act === p.key} disabled={busy} onClick={() => open(p.key, () => upgradeAction(p.key))}>
                  {current === "free" ? `Upgrade to ${p.name}` : `Switch to ${p.name}`}
                </Button>
              )}
            </div>
          </section>
        ))}
      </div>
      {canManage && hasAccount && (
        <div>
          <Button variant="outline" pending={busy && act === "portal"} disabled={busy} onClick={() => open("portal", portalAction)}>Manage billing</Button>
          <p className="mt-2 text-sm text-muted-foreground">Update your card, download receipts or cancel. Payments are handled by Dodo Payments.</p>
        </div>
      )}
    </>
  );
}
