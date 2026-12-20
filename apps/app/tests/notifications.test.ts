import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDb, stopDb } from "./setup-db";
import { User } from "@/models/User";
import { createOrganization } from "@/server/services/onboarding";
import { createQuote, markSent, recordView, addCustomerComment } from "@/server/services/quotes";
import { activityRepo } from "@/server/repositories/activity";
import { listNotifications, markNotificationsSeen } from "@/server/services/notifications";

let A: { orgId: string; userId: string }, A2: { orgId: string; userId: string }, B: { orgId: string; userId: string };
let orgA: Awaited<ReturnType<typeof createOrganization>>;

beforeAll(async () => {
  await startDb();
  const [ua, ub] = await User.create([{ email: "n-a@example.com" }, { email: "n-b@example.com" }]);
  orgA = await createOrganization(String(ua._id), { businessName: "Notify Co", trades: ["hvac"], currency: "USD", taxRateBps: 0 });
  const orgB = await createOrganization(String(ub._id), { businessName: "Quiet Co", trades: ["hvac"], currency: "USD", taxRateBps: 0 });
  A = { orgId: String(orgA._id), userId: String(ua._id) };
  B = { orgId: String(orgB._id), userId: String(ub._id) };
  // a second member of org A, to show read state is per user
  const u2 = await User.create({ email: "n-a2@example.com" });
  const { Membership } = await import("@/models/Membership");
  await Membership.create({ userId: u2._id, organizationId: orgA._id, role: "estimator" });
  A2 = { orgId: A.orgId, userId: String(u2._id) };
});
afterAll(stopDb);

describe("notifications", () => {
  it("lists customer and automatic events, counts unread per user, and clears on seen", async () => {
    const q = await createQuote(A, orgA.toObject());
    await markSent(A, String(q._id), {}); // the contractor's own action is not a notification
    await recordView(q.publicToken, {}, false);
    await addCustomerComment(q.publicToken, "Can you start Monday?", {});
    await activityRepo.log(A, { entity: "quote", entityId: q._id, action: "follow_up_sent", actor: "system" });

    const first = await listNotifications(A);
    expect(first.unread).toBe(3);
    expect(first.items.map((i) => i.text)).toEqual([`Follow-up emailed for ${q.number}`, `Customer commented on ${q.number}`, `${q.number} viewed by customer`]);
    expect(first.items.every((i) => i.unread)).toBe(true);

    await markNotificationsSeen(A, new Date(Date.now() + 1000));
    expect((await listNotifications(A)).unread).toBe(0);
    expect((await listNotifications(A2)).unread).toBe(3); // the other member hasn't looked yet

    await new Promise((r) => setTimeout(r, 1100));
    await recordView(q.publicToken, {}, false);
    const after = await listNotifications(A);
    expect(after.unread).toBe(1);
    expect(after.items[0].unread).toBe(true);
    expect(after.items[1].unread).toBe(false);
  });

  it("never shows another org's events", async () => {
    const res = await listNotifications(B);
    expect(res.unread).toBe(0);
    expect(res.items).toHaveLength(0);
  });
});
