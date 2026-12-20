"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { getTenant, requireRole } from "@/server/tenant";
import { run } from "@/server/action";
import { portalUrl, startUpgrade } from "@/server/services/billing";
import { User } from "@/models/User";
import { rateLimit } from "@/lib/rate-limit";

async function billingUrl() {
  const h = await headers();
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return `${base}/settings/billing`;
}

/** Returns the URL to open: Dodo checkout, or the billing page after an in-place plan change. */
export async function upgradeAction(plan: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    await rateLimit(`billing:${t.orgId}`, 10, 300);
    const me = await User.findById(t.userId).select("name email").lean();
    return startUpgrade(t.org.subscription, { orgId: t.orgId, plan: z.enum(["pro", "team"]).parse(plan), email: me!.email, name: me?.name, returnUrl: await billingUrl() });
  });
}

export async function portalAction() {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    await rateLimit(`billing:${t.orgId}`, 10, 300);
    return portalUrl(t.org.subscription);
  });
}
