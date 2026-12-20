import { nanoid } from "nanoid";
import { computeTotals, type TotalsInput } from "@/lib/money/totals";
import { PlanLimitError, can, limits } from "@/lib/limits";
import type { QuoteSaveInput } from "@/lib/validators";
import type { OrganizationDoc } from "@/models/Organization";
import type { QuoteDoc } from "@/models/Quote";
import { quotesRepo } from "@/server/repositories/quotes";
import { setUnset } from "@/server/repositories/base";
import { customersRepo } from "@/server/repositories/customers";
import { templatesRepo } from "@/server/repositories/library";
import { activityRepo } from "@/server/repositories/activity";
import type { TenantCtx } from "@/server/tenant";

type Org = Pick<OrganizationDoc, "quoteNumberFormat" | "defaultTaxRateBps" | "defaultDepositBps" | "defaultValidDays" | "defaultTerms" | "pdfLayout" | "subscription">;

export class NotFoundError extends Error {
  name = "NotFoundError";
  constructor(what = "Quote") { super(`${what} not found`); }
}

/** "Q-{YYYY}-{0001}" -> "Q-2026-0042". The counter resets yearly when the format has {YYYY}. */
export function formatQuoteNumber(format: string, seq: number, now = new Date()) {
  const yyyy = String(now.getFullYear());
  return format.replace("{YYYY}", yyyy).replace(/\{(0+)(\d*)\}/, (_, zeros: string, rest: string) => String(seq).padStart(zeros.length + rest.length, "0"));
}

export const totalsFor = (q: Pick<QuoteSaveInput, "sections" | "taxRateBps" | "discount" | "deposit">) =>
  computeTotals({ sections: q.sections, taxRateBps: q.taxRateBps, discount: q.discount, deposit: q.deposit } as TotalsInput);

/** "$960.56", or "$960.56 – $1,480.56" for a quote with good/better/best options. */
export function priceLabel(q: Pick<QuoteSaveInput, "sections" | "taxRateBps" | "discount" | "deposit"> & { options?: { sections: unknown }[] | null }, fmt: (n: number) => string) {
  if ((q.options?.length ?? 0) < 2) return fmt(totalsFor(q).total);
  const ts = q.options!.map((o) => totalsFor({ ...q, sections: o.sections as QuoteSaveInput["sections"] }).total);
  return `${fmt(Math.min(...ts))} – ${fmt(Math.max(...ts))}`;
}

const monthStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);

export async function createQuote(ctx: TenantCtx, org: Org, opts: { customerId?: string; templateId?: string } = {}) {
  const lim = limits(org.subscription as never);
  if (Number.isFinite(lim.quotesPerMonth) && (await quotesRepo.countSince(ctx, monthStart())) >= lim.quotesPerMonth) {
    throw new PlanLimitError(`more than ${lim.quotesPerMonth} quotes a month`);
  }
  const format = org.quoteNumberFormat || "Q-{YYYY}-{0001}";
  const seq = await quotesRepo.nextSeq(ctx, format.includes("{YYYY}") ? `quote-${new Date().getFullYear()}` : "quote");
  const template = opts.templateId ? await templatesRepo.get(ctx, opts.templateId) : null;
  const customerId = opts.customerId && (await customersRepo.exists(ctx, opts.customerId)) ? opts.customerId : undefined;

  const doc = {
    number: formatQuoteNumber(format, seq),
    title: template?.name ?? "New quote",
    customerId,
    createdBy: ctx.userId,
    sections: template?.sections?.length ? template.sections : [{ title: "Scope of work", items: [] }],
    taxRateBps: org.defaultTaxRateBps ?? 0,
    deposit: { type: "percent", value: org.defaultDepositBps ?? 0 },
    discount: { type: "percent", value: 0 },
    validUntil: new Date(Date.now() + (org.defaultValidDays ?? 30) * 86400000),
    terms: template?.terms ?? org.defaultTerms,
    intro: template?.intro,
    exclusions: template?.exclusions,
    warranty: template?.warranty,
    layout: template?.layout ?? org.pdfLayout ?? "classic",
    publicToken: nanoid(24),
  } as Partial<QuoteDoc>;
  doc.totals = totalsFor(doc as never) as never;
  const q = await quotesRepo.create(ctx, doc);
  await activityRepo.log(ctx, { entity: "quote", entityId: q._id, action: "created" });
  return q;
}

type ContentShape = {
  sections?: unknown;
  totals?: { total?: number | null; deposit?: number | null } | null;
  customerId?: unknown;
  jobAddress?: { line1?: string | null; line2?: string | null; city?: string | null; region?: string | null; postalCode?: string | null; country?: string | null } | null;
  taxRateBps?: number | null;
  discount?: { type?: string | null; value?: number | null } | null;
  deposit?: { type?: string | null; value?: number | null } | null;
  intro?: string | null;
  terms?: string | null;
  exclusions?: string | null;
  warranty?: string | null;
};

const scopeKey = (q: ContentShape) =>
  JSON.stringify({
    lines: (q.sections as { items: { description: string; qty: number; unitPrice: number; optional?: boolean }[] }[] | undefined)?.map((s) =>
      s.items.map((i) => [i.description, i.qty, i.unitPrice, !!i.optional]),
    ),
    total: q.totals?.total ?? 0,
  });

/**
 * Comparable fingerprint of what the customer agreed to. Lines and the total come first (the
 * invoice is built from them); the customer-facing settings and legal text are included too, so
 * changing terms, exclusions or the deposit after signing invalidates the signature. Notes and
 * the quote title are deliberately excluded: they are editable after invoicing.
 */
const contentKey = (q: ContentShape) =>
  JSON.stringify({
    scope: JSON.parse(scopeKey(q)),
    customerId: q.customerId ? String(q.customerId) : "",
    jobAddress: JSON.stringify({
      line1: q.jobAddress?.line1 ?? "", line2: q.jobAddress?.line2 ?? "", city: q.jobAddress?.city ?? "",
      region: q.jobAddress?.region ?? "", postalCode: q.jobAddress?.postalCode ?? "", country: q.jobAddress?.country ?? "",
    }),
    depositAmount: q.totals?.deposit ?? 0,
    taxRateBps: q.taxRateBps ?? 0,
    discount: [q.discount?.type ?? "percent", q.discount?.value ?? 0],
    deposit: [q.deposit?.type ?? "percent", q.deposit?.value ?? 0],
    intro: q.intro ?? "",
    terms: q.terms ?? "",
    exclusions: q.exclusions ?? "",
    warranty: q.warranty ?? "",
  });

export class ConflictError extends Error {
  name = "ConflictError";
  constructor() { super("This quote was changed in another tab or device. Reload to get the latest version."); }
}

/** baseRev: the editRev the client last saw. Omit only for trusted server-side callers (seed, tests). */
export async function saveQuote(ctx: TenantCtx, id: string, input: QuoteSaveInput, baseRev?: number) {
  const existing = await quotesRepo.get(ctx, id);
  if (!existing) throw new NotFoundError();
  if (input.customerId && !(await customersRepo.exists(ctx, input.customerId))) throw new NotFoundError("Customer");

  // Options: the chosen one (after acceptance) or the first one is the headline that sections/totals, lists and the PDF summary use.
  const options = (input.options?.length ?? 0) >= 2 ? input.options! : [];
  const picked = options.findIndex((o) => existing.selectedOptionId && o._id === String(existing.selectedOptionId));
  const sections = options.length ? options[Math.max(picked, 0)].sections : input.sections;
  const totals = totalsFor({ ...input, sections });
  const set: Record<string, unknown> = {
    ...input, sections, totals, customerId: input.customerId || undefined, validUntil: input.validUntil ? new Date(input.validUntil) : undefined,
    options: options.map((o) => ({ ...o, totals: totalsFor({ ...input, sections: o.sections }) })),
    selectedOptionId: options.length && picked >= 0 ? existing.selectedOptionId : undefined,
  };

  const changed = contentKey(existing) !== contentKey({ ...input, sections, totals });
  // Once billed, the accepted scope and price are fixed; the invoice was made from them.
  if (changed && ["invoiced", "paid"].includes(existing.status)) throw new QuoteClosedError("This quote has an invoice, so its items, prices and terms are locked. Void the invoice to change them.");
  // Changing the agreed scope, price or legal text voids an existing signature (customer must re-approve).
  const clearsSignature = !!existing.signature?.at && changed;
  if (clearsSignature) Object.assign(set, { signature: undefined, acceptedAt: undefined, status: existing.sentAt ? "sent" : "draft" });
  // Guard against a customer accepting while this save is in flight: if there was no signature when
  // we read the quote, the update only applies while there is still none. An invoice created between
  // the read and write (only possible after acceptance) also makes the guarded write fail.
  const guard: Record<string, unknown> = {};
  if (!existing.signature?.at) guard["signature.at"] = { $exists: false };
  if (changed) guard.status = { $nin: ["invoiced", "paid"] };
  if (baseRev !== undefined) guard.editRev = baseRev;
  const updated = await quotesRepo.updateWhere(ctx, id, guard, { ...setUnset(set), $inc: { editRev: 1 } });
  if (!updated) throw new ConflictError();
  // Only after the write lands: a conflict must not leave a "signature cleared" entry behind.
  if (clearsSignature) await activityRepo.log(ctx, { entity: "quote", entityId: id, action: "signature_cleared" });
  return updated;
}

export async function duplicateQuote(ctx: TenantCtx, org: Org, id: string) {
  const src = await quotesRepo.get(ctx, id);
  if (!src) throw new NotFoundError();
  const copy = await createQuote(ctx, org, { customerId: src.customerId ? String(src.customerId) : undefined });
  const strip = (sections: QuoteDoc["sections"]) => JSON.parse(JSON.stringify(sections, (k, v) => (k === "_id" ? undefined : v)));
  return quotesRepo.update(ctx, String(copy._id), {
    $set: {
      title: `${src.title} (copy)`, sections: strip(src.sections), taxRateBps: src.taxRateBps, discount: src.discount, deposit: src.deposit,
      intro: src.intro, terms: src.terms, exclusions: src.exclusions, warranty: src.warranty, customerNotes: src.customerNotes, internalNotes: src.internalNotes, layout: src.layout, jobAddress: src.jobAddress, totals: src.totals,
      bidSettings: src.bidSettings,
      // without the plan, the copy keeps only the headline option (already in sections)
      options: can(org.subscription as never, "options") ? (src.options ?? []).map((o) => ({ name: o.name, sections: strip(o.sections), totals: o.totals })) : [],
    },
  });
}

/** Marks the quote sent and stores a snapshot of exactly what the customer receives. */
export async function markSent(ctx: TenantCtx, id: string, meta: Record<string, unknown>) {
  const q = await quotesRepo.get(ctx, id);
  if (!q) throw new NotFoundError();
  const version = (await quotesRepo.versionCount(ctx, id)) + 1;
  // Re-sending a declined quote reopens it. Drafts/expired quotes also open on send; an accepted or
  // invoiced quote keeps its status (the email is a copy of the current state).
  const reopened = ["draft", "expired", "declined"].includes(q.status);
  const status = reopened ? "sent" : q.status;
  const updated = await quotesRepo.update(ctx, id, {
    $set: { status, sentAt: new Date(), version, followUpsSent: 0 }, // reminders restart from each send
    ...(q.status === "declined" ? { $unset: { declinedAt: 1, declineReason: 1 } } : {}),
    $push: {
      versions: {
        version, at: new Date(), sections: q.sections, totals: q.totals,
        options: (q.options ?? []).map((o) => ({ name: o.name, sections: o.sections, totals: o.totals })),
        taxRateBps: q.taxRateBps, discount: q.discount, deposit: q.deposit,
        intro: q.intro, terms: q.terms, exclusions: q.exclusions, warranty: q.warranty,
      },
    },
  });
  await activityRepo.log(ctx, { entity: "quote", entityId: id, action: "sent", meta });
  return updated;
}

type Client = { ip?: string; ua?: string };

/** Customer opened the public link. Contractor previews don't count. */
export async function recordView(token: string, client: Client, isMember: boolean) {
  const q = await quotesRepo.byToken(token);
  if (!q || isMember) return q;
  const ctx = { orgId: String(q.organizationId) };
  if (!q.viewedAt) q.viewedAt = new Date();
  if (q.status === "sent") q.status = "viewed";
  if (q.status !== "accepted" && q.validUntil && q.validUntil < new Date() && ["sent", "viewed"].includes(q.status)) q.status = "expired";
  await q.save();
  await activityRepo.log(ctx, { entity: "quote", entityId: q._id, action: "viewed", actor: "customer", ...client });
  return q;
}

export class QuoteClosedError extends Error {
  name = "QuoteClosedError";
  constructor(msg = "This quote can no longer be changed.") { super(msg); }
}

export async function decide(token: string, d: { decision: "accept" | "decline"; name?: string; reason?: string; selectedOptionalIds: string[]; selectedOptionId?: string; signature?: string }, client: Client) {
  const q = await quotesRepo.byToken(token);
  if (!q) throw new NotFoundError();
  if (!["sent", "viewed"].includes(q.status)) throw new QuoteClosedError();
  if (q.validUntil && q.validUntil < new Date()) throw new QuoteClosedError("This quote has expired. Ask for an updated quote.");
  const ctx = { orgId: String(q.organizationId) };

  if (d.decision === "accept") {
    if (!d.name?.trim()) throw new QuoteClosedError("Type your full name to accept.");
    const chosen = new Set(d.selectedOptionalIds);
    const tick = (sections: typeof q.sections) => { for (const s of sections) for (const i of s.items) if (i.optional) i.selected = chosen.has(String(i._id)); };
    if (q.options?.length) {
      const opt = q.options.find((o) => String(o._id) === d.selectedOptionId);
      if (!opt) throw new QuoteClosedError("Pick one of the options to accept.");
      tick(opt.sections); // kept on the option too, so later builder saves don't read as a change
      opt.totals = totalsFor({ sections: opt.sections as never, taxRateBps: q.taxRateBps, discount: q.discount as never, deposit: q.deposit as never }) as never;
      q.set("sections", JSON.parse(JSON.stringify(opt.sections)));
      q.selectedOptionId = opt._id;
    } else tick(q.sections);
    q.totals = totalsFor({ sections: q.sections as never, taxRateBps: q.taxRateBps, discount: q.discount as never, deposit: q.deposit as never }) as never;
    q.status = "accepted";
    q.acceptedAt = new Date();
    q.signature = { name: d.name.trim(), imageUrl: d.signature, ip: client.ip, ua: client.ua, at: new Date() };
  } else {
    q.status = "declined";
    q.declinedAt = new Date();
    q.declineReason = d.reason;
  }
  await q.save();
  await activityRepo.log(ctx, { entity: "quote", entityId: q._id, action: d.decision === "accept" ? "accepted" : "declined", actor: "customer", ...client, meta: { name: d.name, reason: d.reason } });
  return q;
}

export async function addCustomerComment(token: string, body: string, client: Client) {
  const q = await quotesRepo.byToken(token);
  if (!q) throw new NotFoundError();
  q.comments.push({ from: "customer", body, at: new Date() });
  await q.save();
  await activityRepo.log({ orgId: String(q.organizationId) }, { entity: "quote", entityId: q._id, action: "commented", actor: "customer", ...client });
  return q;
}
