import { markupFromPrice } from "@/lib/money/totals";
import { tryFormula } from "@/lib/money/formula";
import type { AssemblyInput, TemplateInput } from "@/lib/validators";
import { assembliesRepo, templatesRepo } from "@/server/repositories/library";
import { quotesRepo } from "@/server/repositories/quotes";
import { activityRepo } from "@/server/repositories/activity";
import { setUnset } from "@/server/repositories/base";
import type { TenantCtx } from "@/server/tenant";
import { ConflictError, NotFoundError, QuoteClosedError, totalsFor } from "./quotes";

/** Safe to show to the user: a library item or one of its formulas is unusable. */
export class LibraryError extends Error {
  name = "LibraryError";
}

type Line = {
  description: string;
  qty: number;
  qtyFormula?: string;
  unit: string;
  unitCost: number;
  unitPrice: number;
  markupBps?: number;
  taxable: boolean;
  optional?: boolean;
  selected?: boolean;
  notes?: string;
  photoUrls?: string[];
  priceBookItemId?: string;
};
type Sections = { title: string; items: Line[] }[];

const roundQty = (n: number) => Math.round(n * 10000) / 10000;
const itemCount = (sections: { items: unknown[] }[]) => sections.reduce((n, s) => n + s.items.length, 0);

/**
 * Template lines are quote lines without the quote-specific state: Mongo assigns a fresh id,
 * optional lines start unselected, and markup stays consistent with cost and price.
 */
function templateSections(sections: Sections) {
  return sections.map((s) => ({
    title: s.title,
    items: (s.items ?? []).map((i) => ({
      description: i.description,
      qty: roundQty(i.qty),
      unit: i.unit,
      unitCost: i.unitCost,
      unitPrice: i.unitPrice,
      markupBps: markupFromPrice(i.unitCost, i.unitPrice),
      taxable: i.taxable,
      optional: !!i.optional,
      selected: false,
      notes: i.notes,
      photoUrls: [],
    })),
  }));
}

export async function saveTemplate(ctx: TenantCtx, id: string | null, input: TemplateInput) {
  if (!itemCount(input.sections)) throw new LibraryError("Add at least one line to the template.");
  const data = { ...input, sections: templateSections(input.sections as Sections) };
  if (id) {
    const updated = await templatesRepo.update(ctx, id, data);
    if (!updated) throw new NotFoundError("Template");
    return updated;
  }
  return templatesRepo.create(ctx, data);
}

export async function deleteTemplate(ctx: TenantCtx, id: string) {
  const r = await templatesRepo.remove(ctx, id);
  if (!r?.deletedCount) throw new NotFoundError("Template");
}

export async function duplicateTemplate(ctx: TenantCtx, id: string) {
  const src = await templatesRepo.get(ctx, id);
  if (!src) throw new NotFoundError("Template");
  return templatesRepo.create(ctx, {
    name: `${src.name} (copy)`.slice(0, 200), trade: src.trade, layout: src.layout,
    intro: src.intro, terms: src.terms, exclusions: src.exclusions, warranty: src.warranty,
    sections: templateSections(JSON.parse(JSON.stringify(src.sections)) as Sections),
  });
}

/** "Save as template" on an existing quote: keep its scope and the text blocks customers see. */
export async function saveQuoteAsTemplate(ctx: TenantCtx, quoteId: string, name?: string) {
  const q = await quotesRepo.get(ctx, quoteId);
  if (!q) throw new NotFoundError();
  if (!itemCount(q.sections)) throw new LibraryError("Add at least one line to the quote before saving it as a template.");
  return templatesRepo.create(ctx, {
    name: (name?.trim() || q.title || `Quote ${q.number}`).slice(0, 200),
    layout: q.layout ?? "classic",
    intro: q.intro, terms: q.terms, exclusions: q.exclusions, warranty: q.warranty,
    sections: templateSections(JSON.parse(JSON.stringify(q.sections)) as Sections),
  });
}

/**
 * Assembly formulas are evaluated with the variables' defaults at save time, so the stored `qty`
 * is always a usable number even if the formula is later edited.
 */
export async function saveAssembly(ctx: TenantCtx, id: string | null, input: AssemblyInput) {
  const vars = Object.fromEntries(input.variables.map((v) => [v.key, v.defaultValue]));
  const names = input.variables.map((v) => v.key);
  const items = input.items.map((i) => {
    let qty = roundQty(i.qty);
    if (i.qtyFormula?.trim()) {
      const calculated = tryFormula(i.qtyFormula, vars);
      if (calculated === null) {
        throw new LibraryError(
          names.length
            ? `The quantity formula "${i.qtyFormula}" can't be calculated. Use numbers and the variables ${names.join(", ")}.`
            : `The quantity formula "${i.qtyFormula}" can't be calculated. Use numbers, or add a variable first.`,
        );
      }
      qty = roundQty(calculated);
    }
    return {
      description: i.description, qty, qtyFormula: i.qtyFormula?.trim() || undefined, unit: i.unit,
      unitCost: i.unitCost, unitPrice: i.unitPrice, taxable: i.taxable,
      priceBookItemId: i.priceBookItemId || undefined,
    };
  });
  const data = { name: input.name, trade: input.trade, variables: input.variables, items };
  if (id) {
    const updated = await assembliesRepo.update(ctx, id, data);
    if (!updated) throw new NotFoundError("Assembly");
    return updated;
  }
  return assembliesRepo.create(ctx, data);
}

export async function deleteAssembly(ctx: TenantCtx, id: string) {
  const r = await assembliesRepo.remove(ctx, id);
  if (!r?.deletedCount) throw new NotFoundError("Assembly");
}

export async function duplicateAssembly(ctx: TenantCtx, id: string) {
  const src = await assembliesRepo.get(ctx, id);
  if (!src) throw new NotFoundError("Assembly");
  return assembliesRepo.create(ctx, {
    name: `${src.name} (copy)`.slice(0, 200), trade: src.trade,
    variables: JSON.parse(JSON.stringify(src.variables ?? [])),
    items: JSON.parse(JSON.stringify(src.items ?? [])),
  });
}

/**
 * Restore the content of a version that was sent earlier. The snapshot's tax, discount and deposit
 * are used and totals are recomputed (never trusted from the snapshot). Restoring is an edit: an
 * accepted quote loses its signature, and an invoiced/paid quote is locked.
 */
export async function restoreVersion(ctx: TenantCtx, quoteId: string, version: number) {
  const q = await quotesRepo.versionData(ctx, quoteId);
  if (!q) throw new NotFoundError();
  const snapshot = q.versions?.find((v) => v.version === version);
  if (!snapshot) throw new NotFoundError("Version");
  if (["invoiced", "paid"].includes(q.status)) {
    throw new QuoteClosedError("This quote has an invoice, so its items and prices are locked. Void the invoice to change them.");
  }

  const sections = JSON.parse(JSON.stringify(snapshot.sections ?? [])) as Sections;
  // Snapshots from before the text/settings fields existed have no taxRateBps. For those, keep the
  // quote's current text instead of clearing it; a snapshot that has the marker but empty text was
  // genuinely sent without that block, so restoring clears it.
  const hasText = snapshot.taxRateBps !== undefined;
  const text = hasText
    ? { intro: snapshot.intro, terms: snapshot.terms, exclusions: snapshot.exclusions, warranty: snapshot.warranty }
    : { intro: q.intro, terms: q.terms, exclusions: q.exclusions, warranty: q.warranty };
  const settings = {
    taxRateBps: snapshot.taxRateBps ?? q.taxRateBps ?? 0,
    discount: (snapshot.discount ?? q.discount) as never,
    deposit: (snapshot.deposit ?? q.deposit) as never,
  };
  const totals = totalsFor({ ...settings, sections } as never);
  const options = (snapshot.options ?? []).map((o) => {
    const copy = JSON.parse(JSON.stringify(o)) as { name?: string; sections: Sections };
    return { name: copy.name, sections: copy.sections, totals: totalsFor({ ...settings, sections: copy.sections } as never) };
  });

  const set: Record<string, unknown> = {
    sections, options, totals, selectedOptionId: undefined,
    taxRateBps: settings.taxRateBps, discount: settings.discount, deposit: settings.deposit,
    ...text,
  };
  // Same rule as editing scope: the old approval no longer covers what the quote says.
  if (q.signature?.at) Object.assign(set, { signature: undefined, acceptedAt: undefined, status: q.sentAt ? "sent" : "draft" });

  // The quote must not have been accepted or invoiced since we read it. If it had no signature,
  // require that it still has none; if it did, the status guard stops an invoice race.
  const guard: Record<string, unknown> = { editRev: q.editRev ?? 0, status: { $nin: ["invoiced", "paid"] } };
  if (!q.signature?.at) guard["signature.at"] = { $exists: false };
  const updated = await quotesRepo.updateWhere(ctx, quoteId, guard, { ...setUnset(set), $inc: { editRev: 1 } });
  if (!updated) throw new ConflictError();
  await activityRepo.log(ctx, { entity: "quote", entityId: quoteId, action: "version_restored", meta: { version } });
  if (q.signature?.at) await activityRepo.log(ctx, { entity: "quote", entityId: quoteId, action: "signature_cleared" });
  return updated;
}
