import { Membership } from "@/models/Membership";
import { Quote } from "@/models/Quote";
import { activityRepo } from "@/server/repositories/activity";
import { scoped } from "@/server/repositories/base";
import type { TenantCtx } from "@/server/tenant";

type Ctx = TenantCtx & { userId: string };

const TEXT: Record<string, (n: string) => string> = {
  viewed: (n) => `${n} viewed by customer`,
  accepted: (n) => `${n} accepted by customer`,
  declined: (n) => `${n} declined by customer`,
  commented: (n) => `Customer commented on ${n}`,
  follow_up_sent: (n) => `Follow-up emailed for ${n}`,
  expired: (n) => `${n} expired`,
};

const seenAt = async (ctx: Ctx) => (await Membership.findOne({ userId: ctx.userId, organizationId: ctx.orgId }).select("notificationsSeenAt").lean())?.notificationsSeenAt ?? null;

/** Latest customer and automatic events, with which ones this user hasn't seen. */
export async function listNotifications(ctx: Ctx, limit = 10) {
  const [events, seen] = await Promise.all([activityRepo.feed(ctx, limit), seenAt(ctx)]);
  const quotes = new Map(
    (await Quote.find(scoped(ctx, { _id: { $in: events.map((e) => e.entityId) } })).select("number title").lean()).map((q) => [String(q._id), q]),
  );
  return {
    unread: await activityRepo.countFeedSince(ctx, seen),
    items: events.map((e) => {
      const q = quotes.get(String(e.entityId));
      const number = q?.number ?? "A quote";
      return { id: String(e._id), quoteId: String(e.entityId), text: (TEXT[e.action] ?? ((n: string) => `${n} ${e.action}`))(number), title: q?.title ?? "", at: e.createdAt, unread: !seen || e.createdAt > seen };
    }),
  };
}

export async function markNotificationsSeen(ctx: Ctx, at = new Date()) {
  await Membership.updateOne({ userId: ctx.userId, organizationId: ctx.orgId }, { $set: { notificationsSeenAt: at } });
}
