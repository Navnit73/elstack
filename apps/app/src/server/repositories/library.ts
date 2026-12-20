import { Assembly } from "@/models/Assembly";
import { QuoteTemplate } from "@/models/QuoteTemplate";
import type { TenantCtx } from "@/server/tenant";
import { isId, scoped, setUnset } from "./base";

export const assembliesRepo = {
  list: (ctx: TenantCtx) => Assembly.find(scoped(ctx)).sort({ name: 1 }).lean(),
  get: (ctx: TenantCtx, id: string) => (isId(id) ? Assembly.findOne(scoped(ctx, { _id: id })).lean() : null),
  create: (ctx: TenantCtx, doc: Record<string, unknown>) => Assembly.create({ ...doc, organizationId: ctx.orgId }),
  update: (ctx: TenantCtx, id: string, doc: Record<string, unknown>) =>
    isId(id) ? Assembly.findOneAndUpdate(scoped(ctx, { _id: id }), setUnset(doc), { returnDocument: "after", runValidators: true }).lean() : null,
  remove: (ctx: TenantCtx, id: string) => (isId(id) ? Assembly.deleteOne(scoped(ctx, { _id: id })) : null),
};

export const templatesRepo = {
  list: (ctx: TenantCtx) => QuoteTemplate.find(scoped(ctx)).sort({ name: 1 }).lean(),
  get: (ctx: TenantCtx, id: string) => (isId(id) ? QuoteTemplate.findOne(scoped(ctx, { _id: id })).lean() : null),
  create: (ctx: TenantCtx, doc: Record<string, unknown>) => QuoteTemplate.create({ ...doc, organizationId: ctx.orgId }),
  update: (ctx: TenantCtx, id: string, doc: Record<string, unknown>) =>
    isId(id) ? QuoteTemplate.findOneAndUpdate(scoped(ctx, { _id: id }), setUnset(doc), { returnDocument: "after", runValidators: true }).lean() : null,
  remove: (ctx: TenantCtx, id: string) => (isId(id) ? QuoteTemplate.deleteOne(scoped(ctx, { _id: id })) : null),
};
