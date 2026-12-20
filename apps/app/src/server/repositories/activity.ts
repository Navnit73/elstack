import { Types } from "mongoose";
import { ActivityLog } from "@/models/ActivityLog";
import type { TenantCtx } from "@/server/tenant";
import { scoped } from "./base";
import { emitWebhooks, webhookEventFor } from "@/server/services/integrations";

type LogInput = { entity: "quote" | "customer" | "invoice" | "org"; entityId: string | Types.ObjectId; action: string; actor?: "user" | "customer" | "system"; ip?: string; ua?: string; meta?: Record<string, unknown> };

const FEED_ACTORS = ["customer", "system"] as ("customer" | "system")[];

export const activityRepo = {
  async log(ctx: TenantCtx, e: LogInput) {
    const entry = await ActivityLog.create({ ...e, organizationId: ctx.orgId, userId: ctx.userId });
    // Outgoing webhooks: fire and forget, so a slow receiver never slows the user's request.
    if (webhookEventFor(e.entity, e.action)) void emitWebhooks(ctx.orgId, e.entity, e.entityId, e.action).catch((err) => console.error("webhook emit failed", err));
    return entry;
  },
  recent: (ctx: TenantCtx, limit = 10) => ActivityLog.find(scoped(ctx)).sort({ createdAt: -1, _id: -1 }).limit(limit).lean(),
  /** Header notifications: what customers did (views, decisions, comments) and automatic work (follow-ups, expiry). */
  feed: (ctx: TenantCtx, limit = 10) => ActivityLog.find(scoped(ctx, { actor: { $in: FEED_ACTORS } })).sort({ createdAt: -1, _id: -1 }).limit(limit).lean(),
  countFeedSince: (ctx: TenantCtx, since?: Date | null) =>
    ActivityLog.countDocuments(scoped(ctx, { actor: { $in: FEED_ACTORS }, ...(since ? { createdAt: { $gt: since } } : {}) })),
  forEntity: (ctx: TenantCtx, entityId: string, limit = 50) => ActivityLog.find(scoped(ctx, { entityId })).sort({ createdAt: -1, _id: -1 }).limit(limit).lean(),
};
