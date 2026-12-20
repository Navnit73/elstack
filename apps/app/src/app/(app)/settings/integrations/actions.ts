"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getTenant, requireRole } from "@/server/tenant";
import { run } from "@/server/action";
import { addWebhook, removeWebhook, resetCalendarToken, testWebhook, WEBHOOK_EVENTS, type WebhookEvent } from "@/server/services/integrations";
import { rateLimit } from "@/lib/rate-limit";
import { requireFeature } from "@/lib/limits";

const done = () => revalidatePath("/settings/integrations");

export async function resetCalendarAction() {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    requireFeature(t.org.subscription, "integrations", "integrations");
    await resetCalendarToken(t);
    done();
  });
}

const hookSchema = z.object({ url: z.string().max(500), events: z.array(z.enum(Object.keys(WEBHOOK_EVENTS) as [WebhookEvent, ...WebhookEvent[]])).max(10) });

export async function addWebhookAction(input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    requireFeature(t.org.subscription, "integrations", "integrations");
    const { url, events } = hookSchema.parse(input);
    await addWebhook(t, url, events);
    done();
  });
}

export async function removeWebhookAction(id: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    requireFeature(t.org.subscription, "integrations", "integrations");
    await removeWebhook(t, id);
    done();
  });
}

export async function testWebhookAction(id: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    requireFeature(t.org.subscription, "integrations", "integrations");
    await rateLimit(`hook-test:${t.orgId}`, 10, 60);
    const r = await testWebhook(t, id);
    done();
    return r;
  });
}
