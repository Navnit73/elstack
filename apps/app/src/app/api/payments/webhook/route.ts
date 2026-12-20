import { connectDb } from "@/lib/db";
import { applySubscriptionEvent, dodo, type SubscriptionEvent } from "@/server/services/billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Dodo Payments webhook (Standard Webhooks). Only subscription.* events change state; payment.* events are acknowledged. */
export async function POST(req: Request) {
  const body = await req.text();
  let event: { type: string };
  try {
    event = dodo().webhooks.unwrap(body, { headers: Object.fromEntries(req.headers) });
  } catch (e) {
    console.warn("dodo webhook rejected:", e instanceof Error ? e.message : e);
    return new Response("Invalid signature", { status: 401 });
  }
  if (!event.type.startsWith("subscription.")) return Response.json({ ok: true });
  await connectDb();
  const result = await applySubscriptionEvent(event as SubscriptionEvent);
  if (result !== "applied") console.warn(`dodo webhook ${event.type}: ${result}`);
  return Response.json({ ok: true, result });
}
