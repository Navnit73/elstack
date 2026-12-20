import { Quote, type QuoteDoc } from "@/models/Quote";
import { Counter } from "@/models/ActivityLog";
// populate("customerId") needs the Customer model registered; without this a fresh server crashes on /quotes
import "@/models/Customer";
import "@/models/User";
import type { QuoteStatus } from "@/lib/constants";
import type { TenantCtx } from "@/server/tenant";
import { PAGE_SIZE, escapeRegex, isId, pageOf, scoped } from "./base";

export const quotesRepo = {
  async list(ctx: TenantCtx, opts: { status?: QuoteStatus; q?: string; page?: number; customerId?: string } = {}) {
    const page = pageOf(opts.page);
    const f: Record<string, unknown> = {};
    if (opts.status) f.status = opts.status;
    if (opts.customerId && isId(opts.customerId)) f.customerId = opts.customerId;
    if (opts.q) f.$or = [{ title: { $regex: escapeRegex(opts.q), $options: "i" } }, { number: { $regex: escapeRegex(opts.q), $options: "i" } }];
    const filter = scoped(ctx, f);
    const [items, total] = await Promise.all([
      Quote.find(filter).select("number title status totals customerId createdBy updatedAt sentAt validUntil").sort({ updatedAt: -1 })
        .skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).populate("customerId", "name").populate("createdBy", "name email").lean(),
      Quote.countDocuments(filter),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  },
  // Sent snapshots (`versions`) grow with every send and only markSent needs their count, so reads skip them.
  get: (ctx: TenantCtx, id: string) => (isId(id) ? Quote.findOne(scoped(ctx, { _id: id })).select("-versions").lean() : null),
  // Version history is read on demand only: the snapshot list is the largest part of a quote document.
  versionList: (ctx: TenantCtx, id: string) =>
    isId(id) ? Quote.findOne(scoped(ctx, { _id: id })).select("number title status sentAt validUntil editRev version versions").lean() : null,
  versionData: (ctx: TenantCtx, id: string) =>
    isId(id) ? Quote.findOne(scoped(ctx, { _id: id })).select("status sentAt editRev taxRateBps discount deposit signature intro terms exclusions warranty versions").lean() : null,
  versionCount: async (ctx: TenantCtx, id: string) =>
    isId(id) ? ((await Quote.findOne(scoped(ctx, { _id: id }), { n: { $size: { $ifNull: ["$versions", []] } } }).lean()) as { n?: number } | null)?.n ?? 0 : 0,
  create: (ctx: TenantCtx, doc: Partial<QuoteDoc>) => Quote.create({ ...doc, organizationId: ctx.orgId }),
  update: (ctx: TenantCtx, id: string, update: Record<string, unknown>) =>
    isId(id) ? Quote.findOneAndUpdate(scoped(ctx, { _id: id }), update, { returnDocument: "after", runValidators: true, projection: { versions: 0 } }).lean() : null,
  /** Update only if the quote still matches `extra` (e.g. an expected editRev). Null when it doesn't. */
  updateWhere: (ctx: TenantCtx, id: string, extra: Record<string, unknown>, update: Record<string, unknown>) =>
    isId(id) ? Quote.findOneAndUpdate(scoped(ctx, { _id: id, ...extra }), update, { returnDocument: "after", runValidators: true, projection: { versions: 0 } }).lean() : null,
  remove: (ctx: TenantCtx, id: string) => (isId(id) ? Quote.deleteOne(scoped(ctx, { _id: id })) : null),
  countSince: (ctx: TenantCtx, since: Date) => Quote.countDocuments(scoped(ctx, { createdAt: { $gte: since } })),
  async statusStats(ctx: TenantCtx) {
    const rows = await Quote.aggregate<{ _id: QuoteStatus; count: number; value: number }>([
      { $match: scoped(ctx) },
      { $group: { _id: "$status", count: { $sum: 1 }, value: { $sum: "$totals.total" } } },
    ]);
    return Object.fromEntries(rows.map((r) => [r._id, { count: r.count, value: r.value }])) as Partial<Record<QuoteStatus, { count: number; value: number }>>;
  },
  /** Public access by unguessable token only. */
  byToken: (token: string) => (typeof token === "string" && token.length >= 20 && token.length <= 64 ? Quote.findOne({ publicToken: token }) : null),
  async nextSeq(ctx: TenantCtx, key: string) {
    const c = await Counter.findOneAndUpdate(scoped(ctx, { key }), { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
    return c.seq;
  },
};
