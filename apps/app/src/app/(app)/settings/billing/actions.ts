"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { getTenantUnpaid, requireRole } from "@/server/tenant";
import { run } from "@/server/action";
import { portalUrl, startUpgrade } from "@/server/services/billing";
import { User } from "@/models/User";
import { effectivePlan } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";

async function billingUrl(paid: boolean) {
  const h = await headers();
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  // Unpaid users come back to the paywall page, which forwards them into the app once the webhook lands.
  return `${base}${paid ? "/settings/billing" : "/subscribe"}`;
}

/** Returns the URL to open: Dodo checkout, or the billing page after an in-place plan change. */
export async function upgradeAction(plan: unknown) {
  return run(async () => {
    const t = await getTenantUnpaid();
    requireRole(t, "admin");
    await rateLimit(`billing:${t.orgId}`, 10, 300);
    const me = await User.findById(t.userId).select("name email").lean();
    return startUpgrade(t.org.subscription, { orgId: t.orgId, plan: z.enum(["pro", "team"]).parse(plan), email: me!.email, name: me?.name, returnUrl: await billingUrl(effectivePlan(t.org.subscription) !== "free") });
  });
}

export async function portalAction() {
  return run(async () => {
    const t = await getTenantUnpaid();
    requireRole(t, "admin");
    await rateLimit(`billing:${t.orgId}`, 10, 300);
    return portalUrl(t.org.subscription);
  });
}
