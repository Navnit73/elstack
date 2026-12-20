/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getTenant } from "@/server/tenant";
import { quotesRepo } from "@/server/repositories/quotes";
import { customersRepo } from "@/server/repositories/customers";
import { invoicesRepo } from "@/server/repositories/invoices";
import { takeoffCatalogFor } from "@/server/services/electrical";
import { plain } from "@/server/repositories/base";
import { can } from "@/lib/limits";
import { DEFAULT_BID_SETTINGS } from "@/lib/electrical/bid";
import { QuoteBuilder } from "@/components/quote/QuoteBuilder";
import type { BQuote } from "@/components/quote/types";

export const metadata: Metadata = { title: "Edit quote" };

const toSections = (sections: any[] | undefined): BQuote["sections"] =>
  (sections ?? []).map((s) => ({
    _id: s._id as string, title: s.title ?? "",
    items: (s.items as Record<string, any>[]).map((i) => ({ ...i, _id: i._id as string, qtyFormula: i.qtyFormula ?? undefined, notes: i.notes ?? undefined, priceBookItemId: (i.priceBookItemId as string | undefined) ?? undefined, photoUrls: i.photoUrls ?? [] })) as BQuote["sections"][number]["items"],
  }));

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTenant();
  const doc = await quotesRepo.get(t, id);
  if (!doc) notFound();
  const q = plain(doc);
  const [c, invoice, takeoffCatalog] = await Promise.all([
    doc.customerId ? customersRepo.get(t, String(doc.customerId)) : null,
    invoicesRepo.forQuote(t, id),
    takeoffCatalogFor(t),
  ]);
  const h = await headers();
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  const initial: BQuote = {
    _id: id, editRev: q.editRev ?? 0, number: q.number, title: q.title ?? "", status: q.status ?? "draft", publicToken: q.publicToken, customerId: (q.customerId as string | undefined) ?? null,
    jobAddress: (q.jobAddress as BQuote["jobAddress"]) ?? {},
    sections: toSections(q.sections),
    options: (q.options ?? []).map((o) => ({ _id: o._id as unknown as string, name: o.name ?? "", sections: toSections(o.sections) })),
    selectedOptionId: (q.selectedOptionId as string | undefined) ?? null,
    discount: { type: (q.discount?.type ?? "percent") as "percent" | "fixed", value: q.discount?.value ?? 0 },
    deposit: { type: (q.deposit?.type ?? "percent") as "percent" | "fixed", value: q.deposit?.value ?? 0 },
    taxRateBps: q.taxRateBps ?? 0, validUntil: (q.validUntil as string | undefined) ?? null,
    intro: q.intro ?? undefined, terms: q.terms ?? undefined, exclusions: q.exclusions ?? undefined, warranty: q.warranty ?? undefined, customerNotes: q.customerNotes ?? undefined, internalNotes: q.internalNotes ?? undefined, layout: (q.layout ?? "classic") as BQuote["layout"],
    bidSettings: {
      overheadBps: q.bidSettings?.overheadBps ?? DEFAULT_BID_SETTINGS.overheadBps,
      lostTimeBps: q.bidSettings?.lostTimeBps ?? DEFAULT_BID_SETTINGS.lostTimeBps,
      targetMarginBps: Math.min(9500, q.bidSettings?.targetMarginBps ?? DEFAULT_BID_SETTINGS.targetMarginBps),
    },
  };
  return (
    <QuoteBuilder initial={initial} publicUrl={`${base}/q/${q.publicToken}`} invoiceId={invoice ? String(invoice._id) : null} takeoffCatalog={takeoffCatalog} readOnly={t.role === "viewer"}
      org={{ currency: t.org.currency ?? "USD", locale: t.org.locale ?? "en-US", defaultMarkupBps: t.org.defaultMarkupBps ?? 2000, name: t.org.name, email: t.org.email, canOptions: can(t.org.subscription, "options") }}
      initialCustomer={c ? { id: String(c._id), name: c.name, email: c.email ?? null, phone: c.phone ?? null } : null} />
  );
}
