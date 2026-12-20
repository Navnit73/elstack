"use server";
import { revalidatePath } from "next/cache";
import { getTenant, requireRole } from "@/server/tenant";
import { run, UserError } from "@/server/action";
import { priceBookRepo } from "@/server/repositories/priceBook";
import { priceBookItemSchema } from "@/lib/validators";
import { toMinor } from "@/lib/money";
import { markupFromPrice } from "@/lib/money/totals";
import { UNITS } from "@/lib/constants";

export async function savePriceBookItemAction(id: string | null, input: unknown) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    const data = priceBookItemSchema.parse(input);
    const item = id ? await priceBookRepo.update(t, id, data) : await priceBookRepo.create(t, data);
    if (!item) throw new UserError("Item not found");
    revalidatePath("/price-book");
    return { id: String(item._id) };
  });
}

export async function deletePriceBookItemAction(id: string) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "admin");
    await priceBookRepo.remove(t, id);
    revalidatePath("/price-book");
  });
}

/** Rows parsed client-side from CSV; each is validated here. Bad rows are reported, not silently dropped. */
export async function importPriceBookAction(rows: Record<string, string>[]) {
  return run(async () => {
    const t = await getTenant();
    requireRole(t, "estimator");
    if (!Array.isArray(rows) || rows.length > 2000) throw new UserError("Import up to 2,000 rows at a time.");
    const good = [], errors: string[] = [];
    for (const [i, r] of rows.entries()) {
      const unitCost = toMinor(r.unitCost ?? r.cost ?? "0") ?? NaN, unitPrice = toMinor(r.unitPrice ?? r.price ?? "0") ?? NaN;
      const unit = (r.unit ?? "ea").trim().toLowerCase();
      const parsed = priceBookItemSchema.safeParse({
        name: r.name, description: r.description, unit: (UNITS as readonly string[]).includes(unit) ? unit : "ea", unitCost, unitPrice,
        markupBps: markupFromPrice(unitCost, unitPrice), taxable: !/^(no|false|0)$/i.test(r.taxable ?? "yes"), category: r.category, sku: r.sku, active: true,
      });
      if (parsed.success) good.push(parsed.data);
      else errors.push(`Row ${i + 2}: ${parsed.error.issues[0].path.join(".")} ${parsed.error.issues[0].message}`);
    }
    if (good.length) await priceBookRepo.insertMany(t, good);
    revalidatePath("/price-book");
    return { imported: good.length, errors: errors.slice(0, 20), skipped: errors.length };
  });
}
