import { Customer } from "@/models/Customer";
import type { CustomerInput } from "@/lib/validators";
import type { TenantCtx } from "@/server/tenant";
import { PAGE_SIZE, escapeRegex, isId, pageOf, scoped, setUnset } from "./base";

const toDoc = (i: CustomerInput) => ({ name: i.name, email: i.email, phone: i.phone, company: i.company, notes: i.notes, addresses: i.address ? [i.address] : [] });

export const customersRepo = {
  async list(ctx: TenantCtx, opts: { q?: string; page?: number } = {}) {
    const page = pageOf(opts.page);
    const filter = opts.q ? scoped(ctx, { $or: ["name", "email", "company", "phone"].map((f) => ({ [f]: { $regex: escapeRegex(opts.q!), $options: "i" } })) }) : scoped(ctx);
    const [items, total] = await Promise.all([
      Customer.find(filter).sort({ name: 1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      Customer.countDocuments(filter),
    ]);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  },
  get: (ctx: TenantCtx, id: string) => (isId(id) ? Customer.findOne(scoped(ctx, { _id: id })).lean() : null),
  /** Lightweight list for selectors (takeoff, statements). */
  options: (ctx: TenantCtx) => Customer.find(scoped(ctx)).select("name").sort({ name: 1 }).lean(),
  create: (ctx: TenantCtx, input: CustomerInput) => Customer.create({ ...toDoc(input), organizationId: ctx.orgId }),
  insertMany: (ctx: TenantCtx, inputs: CustomerInput[]) => Customer.insertMany(inputs.map((i) => ({ ...toDoc(i), organizationId: ctx.orgId }))),
  update: (ctx: TenantCtx, id: string, input: CustomerInput) =>
    isId(id) ? Customer.findOneAndUpdate(scoped(ctx, { _id: id }), setUnset(toDoc(input)), { returnDocument: "after" }).lean() : null,
  remove: (ctx: TenantCtx, id: string) => (isId(id) ? Customer.deleteOne(scoped(ctx, { _id: id })) : null),
  exists: async (ctx: TenantCtx, id: string) => isId(id) && !!(await Customer.exists(scoped(ctx, { _id: id }))),
};
