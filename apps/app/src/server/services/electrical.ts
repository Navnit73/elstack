import { Types } from "mongoose";
import { ELECTRICAL_CATALOG, withMarkup, type TakeoffCatalogItem } from "@/lib/electrical/catalog";
import { calculateTakeoff, type TakeoffInput } from "@/lib/electrical/takeoff";
import { takeoffToSections } from "@/lib/electrical/toQuote";
import { priceBookRepo } from "@/server/repositories/priceBook";
import { customersRepo } from "@/server/repositories/customers";
import { quotesRepo } from "@/server/repositories/quotes";
import { createQuote, NotFoundError, saveQuote } from "./quotes";
import type { TenantCtx } from "@/server/tenant";
import type { OrganizationDoc } from "@/models/Organization";
import type { QuoteSaveInput } from "@/lib/validators";
import type { QuoteDoc } from "@/models/Quote";

/** The org's current electrical material prices, with the built-in starter catalog as fallback. */
export async function takeoffCatalogFor(ctx: TenantCtx): Promise<TakeoffCatalogItem[]> {
  const items = await priceBookRepo.all(ctx);
  const bySku = new Map(items.filter((i) => i.sku).map((i) => [String(i.sku).toUpperCase(), i]));
  const byName = new Map(items.map((i) => [i.name.trim().toLowerCase(), i]));
  return ELECTRICAL_CATALOG.map((m) => {
    const own = bySku.get(m.sku) ?? byName.get(m.description.toLowerCase());
    return withMarkup({
      ...m,
      // Keep the org's own item name when they rename a catalog material; the SKU still ties it
      // to the takeoff recipe.
      description: own?.name ?? m.description,
      unitCost: own?.unitCost ?? m.unitCost,
      unitPrice: own?.unitPrice ?? m.unitPrice,
      taxable: own?.taxable ?? m.taxable,
    }, own ? String(own._id) : null);
  });
}

/**
 * Build a normal quote from the takeoff. The generated lines are ordinary quote sections, so the
 * customer can be picked, prices tweaked, and the quote sent like any other.
 */
export async function createQuoteFromTakeoff(
  ctx: TenantCtx,
  org: OrganizationDoc,
  input: TakeoffInput & { title?: string; customerId?: string },
) {
  const catalog = await takeoffCatalogFor(ctx);
  const result = calculateTakeoff({ rows: input.rows, wastePct: input.wastePct });
  const sections = takeoffToSections(result, catalog, () => new Types.ObjectId().toHexString());
  // Validate the customer before creating anything, so a stale/removed customer cannot leave a
  // half-built quote behind. The same id is used for both the create and the full save.
  const customerId = input.customerId && (await customersRepo.exists(ctx, input.customerId)) ? input.customerId : undefined;
  if (input.customerId && !customerId) throw new NotFoundError("Customer");
  const created = await createQuote(ctx, org, { customerId });
  const id = String(created._id);
  try {
    const cur = await quotesRepo.get(ctx, id);
    if (!cur) throw new NotFoundError();
    const discount = cur.discount as QuoteDoc["discount"];
    const deposit = cur.deposit as QuoteDoc["deposit"];
    const bidSettings = cur.bidSettings as QuoteDoc["bidSettings"];
    const payload: QuoteSaveInput = {
      title: input.title?.trim() || "Electrical takeoff",
      customerId,
      sections,
      discount: { type: (discount?.type ?? "percent") as "percent" | "fixed", value: discount?.value ?? 0 },
      deposit: { type: (deposit?.type ?? "percent") as "percent" | "fixed", value: deposit?.value ?? 0 },
      taxRateBps: cur.taxRateBps ?? 0,
      validUntil: cur.validUntil ? cur.validUntil.toISOString() : null,
      intro: cur.intro ?? undefined,
      terms: cur.terms ?? undefined,
      exclusions: cur.exclusions ?? undefined,
      warranty: cur.warranty ?? undefined,
      layout: cur.layout ?? "classic",
      bidSettings: bidSettings ? {
        overheadBps: bidSettings.overheadBps ?? 1500,
        lostTimeBps: bidSettings.lostTimeBps ?? 500,
        targetMarginBps: Math.min(9500, bidSettings.targetMarginBps ?? 2500),
      } : undefined,
    };
    await saveQuote(ctx, id, payload);
    return { id, result, catalog };
  } catch (e) {
    // A brand-new quote that could not be fully saved should not remain as an empty shell.
    await quotesRepo.remove(ctx, id);
    throw e;
  }
}
