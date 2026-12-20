import { createHmac } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { Organization } from "@/models/Organization";
import { createOrganization } from "@/server/services/onboarding";
import { applySubscriptionEvent, dodo, startUpgrade, type SubscriptionEvent } from "@/server/services/billing";
import { effectivePlan, limits } from "@/lib/limits";

const SECRET = "whsec_" + Buffer.from("test-secret-key-0123456789").toString("base64");
process.env.DODO_PAYMENTS_API_KEY = "test_key";
process.env.DODO_PAYMENTS_WEBHOOK_KEY = SECRET;
process.env.DODO_PRODUCT_PRO = "pdt_pro";
process.env.DODO_PRODUCT_TEAM = "pdt_team";

let orgId: string;
beforeAll(async () => {
  await startDb();
  const u = await User.create({ email: "pay@example.com" });
  orgId = String((await createOrganization(String(u._id), { businessName: "Paying Co", trades: ["general"], currency: "USD", taxRateBps: 0 }))._id);
});
afterAll(stopDb);

const ev = (type: string, at: string, data: Partial<SubscriptionEvent["data"]> = {}): SubscriptionEvent => ({
  type, timestamp: at,
  data: { subscription_id: "sub_1", product_id: "pdt_pro", status: "active", next_billing_date: "2027-01-11T00:00:00Z", customer: { customer_id: "cus_1" }, metadata: { orgId }, ...data },
});
const sub = async () => (await Organization.findById(orgId).lean())!.subscription!;

describe("plan limits", () => {
  it("keeps access during Dodo's past_due grace period and drops it on hold", () => {
    expect(effectivePlan({ plan: "pro", status: "past_due" })).toBe("pro");
    expect(effectivePlan({ plan: "team", status: "on_hold" })).toBe("free");
    expect(effectivePlan({ plan: "team", status: "canceled" })).toBe("free");
    expect(limits({ plan: "free", status: "active" }).quotesPerMonth).toBe(10);
  });
});

describe("subscription webhooks", () => {
  it("activates the plan for the business named in the checkout metadata", async () => {
    expect(await applySubscriptionEvent(ev("subscription.active", "2026-12-11T10:00:00Z"))).toBe("applied");
    const s = await sub();
    expect([s.plan, s.status, s.dodoCustomerId, s.dodoSubscriptionId]).toEqual(["pro", "active", "cus_1", "sub_1"]);
    expect(s.currentPeriodEnd?.toISOString()).toBe("2027-01-11T00:00:00.000Z");
  });

  it("finds the business by subscription id when metadata is missing, and follows plan changes", async () => {
    expect(await applySubscriptionEvent(ev("subscription.plan_changed", "2026-12-11T11:00:00Z", { product_id: "pdt_team", metadata: {} }))).toBe("applied");
    expect((await sub()).plan).toBe("team");
  });

  it("ignores an event older than the last one applied", async () => {
    expect(await applySubscriptionEvent(ev("subscription.on_hold", "2026-12-11T09:00:00Z", { status: "on_hold" }))).toBe("out_of_order");
    expect((await sub()).status).toBe("active");
  });

  it("ignores unknown products and a replaced subscription's late cancellation", async () => {
    expect(await applySubscriptionEvent(ev("subscription.active", "2026-12-11T12:00:00Z", { product_id: "pdt_other" }))).toBe("ignored");
    expect(await applySubscriptionEvent(ev("subscription.cancelled", "2026-12-11T12:00:00Z", { subscription_id: "sub_old", status: "cancelled" }))).toBe("stale");
    expect((await sub()).plan).toBe("team");
  });

  it("drops to free limits when the subscription is cancelled", async () => {
    expect(await applySubscriptionEvent(ev("subscription.cancelled", "2026-12-11T13:00:00Z", { product_id: "pdt_team", status: "cancelled" }))).toBe("applied");
    expect(effectivePlan(await sub())).toBe("free");
  });
});

describe("webhook signatures", () => {
  const sign = (id: string, ts: string, body: string, secret = SECRET) =>
    "v1," + createHmac("sha256", Buffer.from(secret.slice(6), "base64")).update(`${id}.${ts}.${body}`).digest("base64");
  const body = JSON.stringify(ev("subscription.active", "2026-12-11T10:00:00Z"));
  const ts = String(Math.floor(Date.now() / 1000));

  it("accepts a correctly signed body and rejects a forged one", () => {
    const ok = dodo().webhooks.unwrap(body, { headers: { "webhook-id": "msg_1", "webhook-timestamp": ts, "webhook-signature": sign("msg_1", ts, body) } });
    expect(ok.type).toBe("subscription.active");
    const forged = "whsec_" + Buffer.from("someone-else").toString("base64");
    expect(() => dodo().webhooks.unwrap(body, { headers: { "webhook-id": "msg_1", "webhook-timestamp": ts, "webhook-signature": sign("msg_1", ts, body, forged) } })).toThrow();
  });
});

describe("upgrades", () => {
  const buyer = { orgId: "x", plan: "team" as const, email: "a@example.com", returnUrl: "https://app.example/settings/billing" };
  it("refuses a plan change or a second checkout while a payment is failing or the plan is on hold", async () => {
    for (const status of ["past_due", "on_hold", "paused"]) {
      await expect(startUpgrade({ plan: "pro", status, dodoSubscriptionId: "sub_1" }, buyer)).rejects.toThrow(/Manage billing/);
    }
    await expect(startUpgrade({ plan: "team", status: "active", dodoSubscriptionId: "sub_1" }, buyer)).rejects.toThrow(/already on this plan/);
  });
});
