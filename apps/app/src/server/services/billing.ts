import DodoPayments from "dodopayments";
import { Organization } from "@/models/Organization";
import { isId } from "@/server/repositories/base";
import type { Plan } from "@/lib/limits";

export class BillingError extends Error {
  name = "BillingError";
}

export type PaidPlan = Exclude<Plan, "free">;

let client: DodoPayments | undefined;
export function dodo() {
  if (!process.env.DODO_PAYMENTS_API_KEY) throw new BillingError("Billing isn't set up yet.");
  return (client ??= new DodoPayments({
    bearerToken: process.env.DODO_PAYMENTS_API_KEY,
    webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY,
    // a missing or misspelled value must never resolve to live mode
    environment: process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode",
  }));
}

/** Dodo API failures become a message safe to show; the details go to the server log. */
async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof BillingError) throw e;
    console.error("dodo api", e instanceof Error ? e.message : e);
    throw new BillingError("Dodo Payments couldn't complete that. Please try again in a minute.");
  }
}

export function productFor(plan: PaidPlan) {
  const id = plan === "pro" ? process.env.DODO_PRODUCT_PRO : process.env.DODO_PRODUCT_TEAM;
  if (!id) throw new BillingError("Billing isn't set up yet.");
  return id;
}

export function planForProduct(productId: string): PaidPlan | null {
  if (productId && productId === process.env.DODO_PRODUCT_PRO) return "pro";
  if (productId && productId === process.env.DODO_PRODUCT_TEAM) return "team";
  return null;
}

// Dodo subscription status -> ours. "pending" is left out on purpose: it changes nothing.
const STATUS: Record<string, "active" | "past_due" | "on_hold" | "paused" | "canceled"> = {
  active: "active", past_due: "past_due", on_hold: "on_hold", paused: "paused", cancelled: "canceled", expired: "canceled", failed: "canceled",
};

export type SubscriptionEvent = {
  type: string;
  timestamp: string;
  data: {
    subscription_id: string;
    product_id: string;
    status: string;
    next_billing_date?: string | null;
    cancel_at_next_billing_date?: boolean | null;
    metadata?: Record<string, string> | null;
    customer: { customer_id: string };
  };
};

/** Applies a verified subscription.* webhook to its business. Returns what happened (for logs and tests). */
export async function applySubscriptionEvent(e: SubscriptionEvent) {
  const d = e.data;
  const status = STATUS[d.status];
  const plan = planForProduct(d.product_id);
  const at = new Date(e.timestamp);
  if (!status || !plan || Number.isNaN(at.getTime())) return "ignored";

  // orgId is set by our own checkout (createCheckout); after that the subscription id is enough.
  const orgId = d.metadata?.orgId;
  const org = isId(orgId)
    ? await Organization.findById(orgId).select("subscription").lean()
    : await Organization.findOne({ "subscription.dodoSubscriptionId": d.subscription_id }).select("subscription").lean();
  if (!org) return "unknown_org";

  // A replaced subscription's late events must not override the current one; only a newly active subscription takes over.
  const cur = org.subscription;
  if (cur?.dodoSubscriptionId && cur.dodoSubscriptionId !== d.subscription_id && status !== "active") return "stale";

  const res = await Organization.updateOne(
    { _id: org._id, $or: [{ "subscription.eventAt": null }, { "subscription.eventAt": { $lte: at } }] },
    {
      $set: {
        "subscription.plan": plan,
        "subscription.status": status,
        "subscription.cancelAtPeriodEnd": !!d.cancel_at_next_billing_date,
        "subscription.dodoCustomerId": d.customer.customer_id,
        "subscription.dodoSubscriptionId": d.subscription_id,
        "subscription.eventAt": at,
        ...(d.next_billing_date ? { "subscription.currentPeriodEnd": new Date(d.next_billing_date) } : {}),
      },
    },
  );
  return res.matchedCount ? "applied" : "out_of_order";
}

type Buyer = { orgId: string; plan: PaidPlan; email: string; name?: string | null; returnUrl: string };
type Sub = { plan?: string | null; status?: string | null; dodoSubscriptionId?: string | null; dodoCustomerId?: string | null } | null | undefined;

/** Returns the URL to send the user to: Dodo checkout for a new subscription, or back to billing after a plan change. */
export async function startUpgrade(sub: Sub, b: Buyer) {
  const product = productFor(b.plan);
  if (sub?.dodoSubscriptionId) {
    // Dodo rejects plan changes while past_due, and a new checkout on top of a held subscription would bill twice once it resumes.
    if (sub.status === "past_due" || sub.status === "on_hold" || sub.status === "paused") {
      throw new BillingError("Your last payment didn't go through. Update your card in Manage billing first.");
    }
    if (sub.status === "active") {
      if (sub.plan === b.plan) throw new BillingError("You're already on this plan.");
      // the webhook (subscription.plan_changed) updates the plan
      await call(() => dodo().subscriptions.changePlan(sub.dodoSubscriptionId!, { product_id: product, quantity: 1, proration_billing_mode: "prorated_immediately" }));
      return `${b.returnUrl}?changed=1`;
    }
  }
  const session = await call(() => dodo().checkoutSessions.create({
    product_cart: [{ product_id: product, quantity: 1 }],
    // reuse the Dodo customer when re-subscribing, so the portal shows one billing history
    customer: sub?.dodoCustomerId ? { customer_id: sub.dodoCustomerId } : { email: b.email, ...(b.name ? { name: b.name } : {}) },
    return_url: `${b.returnUrl}?checkout=1`,
    metadata: { orgId: b.orgId },
  }));
  if (!session.checkout_url) throw new BillingError("Couldn't start checkout. Please try again.");
  return session.checkout_url;
}

export async function portalUrl(sub: Sub) {
  if (!sub?.dodoCustomerId) throw new BillingError("There's no billing account yet. Pick a plan first.");
  return (await call(() => dodo().customers.customerPortal.create(sub.dodoCustomerId!))).link;
}
