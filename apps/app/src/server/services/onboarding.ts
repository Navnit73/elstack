import { Types } from "mongoose";
import { nanoid } from "nanoid";
import { Organization } from "@/models/Organization";
import { Membership } from "@/models/Membership";
import { PriceBookItem } from "@/models/PriceBookItem";
import { Assembly } from "@/models/Assembly";
import { QuoteTemplate } from "@/models/QuoteTemplate";
import type { Trade } from "@/lib/constants";
import { markupFromPrice } from "@/lib/money/totals";
import { TRADE_PACKS, cents } from "@/server/tradePacks";
import { ELECTRICAL_CATALOG } from "@/lib/electrical/catalog";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "org";

export type OnboardingInput = { businessName: string; trades: Trade[]; logoUrl?: string; currency: string; taxRateBps: number; terms?: string };

export async function createOrganization(userId: string, input: OnboardingInput) {
  const primary = TRADE_PACKS[input.trades[0]];
  const org = await Organization.create({
    name: input.businessName,
    slug: `${slugify(input.businessName)}-${nanoid(6).toLowerCase()}`,
    trade: input.trades,
    logoUrl: input.logoUrl,
    currency: input.currency,
    locale: input.currency === "INR" ? "en-IN" : input.currency === "GBP" ? "en-GB" : "en-US",
    defaultTaxRateBps: input.taxRateBps,
    defaultDepositBps: primary.depositBps,
    defaultTerms: input.terms || primary.template.terms,
  });
  await Membership.create({ userId, organizationId: org._id, role: "owner" });
  await loadTradePacks(org._id, input.trades);
  return org;
}

/** Seed price book, assemblies and a template for each chosen trade. */
export async function loadTradePacks(orgId: Types.ObjectId | string, trades: Trade[]) {
  const electricalSku = new Map(ELECTRICAL_CATALOG.map((m) => [m.description, m.sku]));
  for (const trade of trades) {
    const pack = TRADE_PACKS[trade];
    const items = await PriceBookItem.insertMany(
      pack.items.map(([name, unit, cost, price, category, taxable = true]) => ({
        organizationId: orgId, name, unit, unitCost: cents(cost), unitPrice: cents(price),
        markupBps: markupFromPrice(cents(cost), cents(price)), taxable, category, trade,
        sku: trade === "electrical" ? electricalSku.get(name) : undefined,
      })),
    );
    const byName = new Map(items.map((i) => [i.name, i]));
    await Assembly.insertMany(
      pack.assemblies.map((a) => ({
        organizationId: orgId, name: a.name, trade, variables: a.variables ?? [],
        items: a.items.map(([description, qtyFormula, unit, cost, price, taxable = true]) => ({
          description, qtyFormula, qty: Number(qtyFormula) || 1, unit, unitCost: cents(cost), unitPrice: cents(price), taxable,
          priceBookItemId: byName.get(description)?._id,
        })),
      })),
    );
    await QuoteTemplate.create({
      organizationId: orgId, name: pack.template.name, trade, terms: pack.template.terms,
      sections: pack.template.sections.map((s) => ({
        title: s.title,
        items: s.items.map((n) => {
          const i = byName.get(n)!;
          return { description: i.name, qty: 1, unit: i.unit, unitCost: i.unitCost, unitPrice: i.unitPrice, markupBps: i.markupBps, taxable: i.taxable, priceBookItemId: i._id };
        }),
      })),
    });
  }
}
