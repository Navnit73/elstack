import { PriceBookItem } from "@/models/PriceBookItem";
import type { PriceBookItemInput } from "@/lib/validators";
import type { TenantCtx } from "@/server/tenant";
import { PAGE_SIZE, escapeRegex, isId, pageOf, scoped, setUnset } from "./base";

export const priceBookRepo = {
  async list(ctx: TenantCtx, opts: { q?: string; page?: number; activeOnly?: boolean; limit?: number } = {}) {
    const page = pageOf(opts.page);
    const limit = Math.min(opts.limit ?? PAGE_SIZE, 100);
    const base: Record<string, unknown> = opts.activeOnly ? { active: true } : {};
    if (opts.q) base.$or = ["name", "category", "sku"].map((f) => ({ [f]: { $regex: escapeRegex(opts.q!), $options: "i" } }));
    const filter = scoped(ctx, base);
    const [items, total] = await Promise.all([
      PriceBookItem.find(filter).sort({ category: 1, name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      PriceBookItem.countDocuments(filter),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
  },
  all: (ctx: TenantCtx) => PriceBookItem.find(scoped(ctx)).sort({ category: 1, name: 1 }).lean(),
  get: (ctx: TenantCtx, id: string) => (isId(id) ? PriceBookItem.findOne(scoped(ctx, { _id: id })).lean() : null),
  create: (ctx: TenantCtx, input: PriceBookItemInput) => PriceBookItem.create({ ...input, organizationId: ctx.orgId }),
  update: (ctx: TenantCtx, id: string, input: PriceBookItemInput) =>
    isId(id) ? PriceBookItem.findOneAndUpdate(scoped(ctx, { _id: id }), setUnset(input), { returnDocument: "after" }).lean() : null,
  remove: (ctx: TenantCtx, id: string) => (isId(id) ? PriceBookItem.deleteOne(scoped(ctx, { _id: id })) : null),
  insertMany: (ctx: TenantCtx, items: PriceBookItemInput[]) => PriceBookItem.insertMany(items.map((i) => ({ ...i, organizationId: ctx.orgId }))),
};
