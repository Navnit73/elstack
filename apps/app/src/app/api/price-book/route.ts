import { NextResponse } from "next/server";
import { getTenant } from "@/server/tenant";
import { priceBookRepo } from "@/server/repositories/priceBook";
import { assembliesRepo } from "@/server/repositories/library";

/** Builder search: price book items plus assemblies matching the query. */
export async function GET(req: Request) {
  const t = await getTenant();
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 100);
  const [{ items }, assemblies] = await Promise.all([priceBookRepo.list(t, { q, activeOnly: true, limit: 40 }), assembliesRepo.list(t)]);
  const ql = q.toLowerCase();
  return NextResponse.json({
    items: items.map((i) => ({ id: String(i._id), name: i.name, description: i.description ?? null, unit: i.unit, unitCost: i.unitCost, unitPrice: i.unitPrice, markupBps: i.markupBps, taxable: i.taxable, category: i.category ?? null })),
    assemblies: assemblies.filter((a) => !ql || a.name.toLowerCase().includes(ql)).map((a) => ({ id: String(a._id), name: a.name, variables: a.variables, items: a.items })),
  });
}
