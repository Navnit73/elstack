import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOutAction } from "../(auth)/actions";
import { getTenantUnpaid } from "@/server/tenant";
import { effectivePlan } from "@/lib/limits";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { BillingPanel } from "../(app)/settings/billing/BillingPanel";

export const metadata: Metadata = { title: "Choose a plan" };

// Hard paywall: getTenant() sends every unpaid account here.
export default async function SubscribePage({ searchParams }: { searchParams: Promise<{ checkout?: string; status?: string }> }) {
  const t = await getTenantUnpaid();
  if (effectivePlan(t.org.subscription) !== "free") redirect("/dashboard");
  const sp = await searchParams;
  const sub = t.org.subscription;
  const canManage = t.role === "owner" || t.role === "admin";
  const failed = sp.checkout && (sp.status === "failed" || sp.status === "cancelled");
  const held = sub?.plan && sub.plan !== "free" && ["on_hold", "paused", "canceled"].includes(sub.status ?? "");

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-6 px-4 py-10">
      <Logo />
      <div>
        <h1 className="text-2xl font-medium">Choose a plan to start using ElStacks</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {held ? "Your subscription isn't active. Resume it in Manage billing, or pick a plan below." : `Subscribe to open ${t.org.name}. Both plans start with a 3-day free trial, and you can cancel any time.`}
        </p>
        {failed ? (
          <p className="mt-2 text-sm text-destructive">The payment didn&apos;t go through. You can try again below.</p>
        ) : sp.checkout ? (
          <p className="mt-2 text-sm text-muted-foreground">Thanks. We&apos;re waiting for Dodo Payments to confirm, usually under a minute. Refresh this page and you&apos;ll go straight in.</p>
        ) : null}
        {!canManage && <p className="mt-2 text-sm text-muted-foreground">Only the owner or an admin can subscribe. Ask them to sign in and choose a plan.</p>}
      </div>
      <BillingPanel current="free" canManage={canManage} hasAccount={!!sub?.dodoCustomerId} />
      <form action={signOutAction}><Button type="submit" variant="ghost">Sign out</Button></form>
    </main>
  );
}
