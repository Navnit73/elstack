import type { Metadata } from "next";
import { getTenant } from "@/server/tenant";
import { effectivePlan, PLAN_LABEL } from "@/lib/limits";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { SettingsNav } from "../nav";
import { BillingPanel } from "./BillingPanel";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ checkout?: string; changed?: string; status?: string }> }) {
  const t = await getTenant();
  const sp = await searchParams;
  const sub = t.org.subscription;
  const plan = effectivePlan(sub);
  const canManage = t.role === "owner" || t.role === "admin";
  const date = sub?.currentPeriodEnd?.toLocaleDateString(t.org.locale ?? "en-US", { dateStyle: "medium" });

  let status = plan === "free" ? "You're on the Free plan." : `You're on ${PLAN_LABEL[plan]}.`;
  if (plan !== "free" && date) status += sub?.cancelAtPeriodEnd ? ` It ends on ${date} and won't renew.` : ` It renews on ${date}.`;
  if (sub?.status === "past_due") status = `Your last ${PLAN_LABEL[plan]} payment failed. Update your card in Manage billing to keep your plan.`;
  if (sub?.status === "on_hold" || sub?.status === "paused") status = `Your ${PLAN_LABEL[sub.plan as "pro" | "team"] ?? ""} plan is on hold, so you're on Free limits. Update your card in Manage billing to resume it.`;

  return (
    <>
      <PageHeader title="Settings" />
      <PageBody>
        <SettingsNav current="billing" />
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm">{status}</p>
          {sp.checkout && (sp.status === "failed" || sp.status === "cancelled") ? (
            <p className="mt-2 text-sm text-destructive">The payment didn&apos;t go through, so your plan hasn&apos;t changed. You can try again below.</p>
          ) : (sp.checkout || sp.changed) && (
            <p className="mt-2 text-sm text-muted-foreground">Thanks. Your plan updates as soon as Dodo Payments confirms the payment, usually within a minute. Refresh this page if it hasn&apos;t changed yet.</p>
          )}
          {!canManage && <p className="mt-2 text-sm text-muted-foreground">Only the owner or an admin can change the plan.</p>}
        </div>
        <BillingPanel current={plan} canManage={canManage} hasAccount={!!sub?.dodoCustomerId} />
      </PageBody>
    </>
  );
}
