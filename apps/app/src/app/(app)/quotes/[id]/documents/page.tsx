import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { quotesRepo } from "@/server/repositories/quotes";
import { customersRepo } from "@/server/repositories/customers";
import { HelpButton } from "@/components/layout/HelpButton";
import { calculateBidSummary } from "@/lib/electrical/bid";
import { buildMaterialList } from "@/lib/electrical/documents";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PrintPageButton } from "@/components/PrintPageButton";

export const metadata: Metadata = { title: "Estimate documents" };

const DOCS = [
  ["bid", "Bid summary"],
  ["phases", "Job phase summary"],
  ["materials", "Material list"],
  ["request", "Quote request"],
  ["po", "Purchase order"],
] as const;
type DocKey = (typeof DOCS)[number][0];

const dateText = (d: Date | string | null | undefined, locale: string, tz?: string) => d ? new Date(d).toLocaleDateString(locale, { dateStyle: "medium", timeZone: tz }) : "—";
const addressLine = (a?: { line1?: string | null; line2?: string | null; city?: string | null; region?: string | null; postalCode?: string | null } | null) =>
  a ? [a.line1, a.line2, [a.city, a.region].filter(Boolean).join(", "), a.postalCode].filter(Boolean).join(", ") : "";

export default async function DocumentsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ doc?: string; vendor?: string }> }) {
  const { id } = await params;
  const t = await getTenant();
  const [q, sp] = await Promise.all([quotesRepo.get(t, id), searchParams]);
  if (!q) notFound();
  const customer = q.customerId ? await customersRepo.get(t, String(q.customerId)) : null;
  const org = t.org;
  const doc: DocKey = DOCS.some(([k]) => k === sp.doc) ? (sp.doc as DocKey) : "bid";
  const vendor = (sp.vendor ?? "").trim().slice(0, 120);
  const locale = org.locale ?? "en-US";
  const m = money(org);
  const b = calculateBidSummary({
    sections: q.sections as never,
    discount: q.discount as never,
    taxRateBps: q.taxRateBps ?? 0,
    deposit: q.deposit as never,
    bidSettings: q.bidSettings as never,
  });
  const materials = buildMaterialList(q.sections as never);
  const today = new Date();
  const link = (key: DocKey) => {
    const p = new URLSearchParams({ doc: key });
    if (vendor) p.set("vendor", vendor);
    return `/quotes/${id}/documents?${p.toString()}`;
  };
  const needsVendor = doc === "request" || doc === "po";

  const orgContact = [org.phone, org.email, org.website].filter(Boolean).join(" · ");
  const address = addressLine(org.address);
  const license = org.licenseNumber ? `License ${org.licenseNumber}` : undefined;
  const issued = q.sentAt ?? q.createdAt ?? today;

  return (
    <div className="min-h-dvh bg-paper pb-16 print:bg-white print:pb-0">
      <header className="print:hidden">
        <div className="flex h-14 items-center gap-2 border-b bg-card px-2 md:px-4">
          <Link href={`/quotes/${id}`} aria-label="Back to quote" className="flex size-11 items-center justify-center rounded-lg hover:bg-muted"><ArrowLeft className="size-5" /></Link>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">Estimate documents</p>
            <p className="truncate text-xs text-muted-foreground">{q.number} · {q.title}</p>
          </div>
          <HelpButton />
          <PrintPageButton />
        </div>
        <nav className="-mx-0 flex gap-2 overflow-x-auto border-b bg-card px-3 py-2" aria-label="Document">
          {DOCS.map(([key, label]) => (
            <Link key={key} href={link(key)} className={cn("flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm", key === doc ? "border-primary bg-primary-soft font-medium text-primary" : "bg-card text-muted-foreground")}>{label}</Link>
          ))}
        </nav>
        {needsVendor && (
          <form className="flex flex-wrap items-center gap-2 border-b bg-paper px-4 py-2 print:hidden" method="get">
            <input type="hidden" name="doc" value={doc} />
            <label htmlFor="vendor" className="text-sm text-muted-foreground">Vendor</label>
            <input id="vendor" name="vendor" defaultValue={vendor} placeholder="Vendor name (optional)" className="h-9 w-64 max-w-full rounded-lg border bg-card px-3 text-sm" />
            <button type="submit" className="h-9 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-muted">Use vendor</button>
          </form>
        )}
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 print:max-w-none print:p-0">
        <article className="rounded-xl border bg-card p-6 shadow-none sm:p-10 print:border-0 print:p-0">
          <header className="flex flex-wrap items-start justify-between gap-6 border-b pb-6">
            <div className="min-w-0">
              {org.logoUrl && <img src={org.logoUrl} alt="" className="mb-3 max-h-14 max-w-48 object-contain" />}
              <p className="text-xl font-semibold">{org.name}</p>
              {address && <p className="mt-1 text-sm text-muted-foreground">{address}</p>}
              {orgContact && <p className="text-sm text-muted-foreground">{orgContact}</p>}
              {license && <p className="text-sm text-muted-foreground">{license}</p>}
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{DOCS.find(([k]) => k === doc)![1]}</p>
              <p className="mt-1 font-mono text-lg font-medium">{doc === "po" ? `PO-${q.number}` : doc === "request" ? `RFQ-${q.number}` : q.number}</p>
              <p className="mt-1 text-sm text-muted-foreground">{dateText(today, locale, org.timezone)}</p>
              {["bid", "phases", "materials"].includes(doc) && <p className="mt-2 inline-block rounded-md bg-warning/15 px-2 py-1 text-xs font-medium text-warning">Internal — not for customer</p>}
            </div>
          </header>

          <section className="grid gap-4 border-b py-5 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{doc === "po" ? "Vendor" : doc === "request" ? "Request to" : "Customer"}</p>
              {needsVendor ? (
                <p className="mt-1 whitespace-pre-line">{vendor || <span className="inline-block min-w-48 border-b border-dashed border-muted-foreground/50">&nbsp;</span>}</p>
              ) : (
                <>
                  <p className="mt-1 font-medium">{customer?.name ?? "No customer"}</p>
                  {customer?.company && <p className="text-muted-foreground">{customer.company}</p>}
                  {addressLine(customer?.addresses?.[0]) && <p className="text-muted-foreground">{addressLine(customer?.addresses?.[0])}</p>}
                  {customer?.email && <p className="text-muted-foreground">{customer.email}</p>}
                </>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Job</p>
              <p className="mt-1 font-medium">{q.title}</p>
              {addressLine(q.jobAddress) && <p className="text-muted-foreground">{addressLine(q.jobAddress)}</p>}
              <p className="text-muted-foreground">Quote issued {dateText(issued, locale, org.timezone)}</p>
              {q.validUntil && doc !== "bid" && doc !== "po" && <p className="text-muted-foreground">Valid until {dateText(q.validUntil, locale, org.timezone)}</p>}
            </div>
          </section>

          {doc === "bid" && (
            <>
              <DocSection title="Bid summary">
                <div className="w-full text-sm">
                  <div className="divide-y">
                    <Row label="Sell price before tax" value={m(b.revenue)} strong />
                    <Row label="Sales tax" value={m(b.tax)} />
                    <Row label="Total including tax" value={m(b.total)} strong />
                    <Row label="Direct materials" value={m(b.materialCost)} />
                    <Row label="Labor" value={`${m(b.laborCost)} (${b.laborHours} hr)`} />
                    <Row label="Overhead" value={m(b.overhead)} />
                    <Row label="Lost time allowance" value={m(b.lostTime)} />
                    <Row label="Total cost" value={m(b.totalCost)} strong />
                    <Row label="Profit" value={`${m(b.profit)} · ${(b.marginBps / 100).toFixed(1)}% margin`} strong />
                    <Row label="Markup on cost" value={b.totalCost > 0 ? `${(b.markupBps / 100).toFixed(1)}%` : "—"} />
                  </div>
                </div>
                {b.totalCost > 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border bg-paper p-4 text-sm sm:grid-cols-4">
                    <div><p className="text-xs text-muted-foreground">Target margin</p><p className="font-medium">{(b.targetMarginBps / 100).toFixed(1)}%</p></div>
                    <div><p className="text-xs text-muted-foreground">Target sell price</p><p className="tabular font-medium">{m(b.targetPrice)}</p></div>
                    <div><p className="text-xs text-muted-foreground">Target profit</p><p className="tabular font-medium">{m(b.targetProfit)}</p></div>
                    <div><p className="text-xs text-muted-foreground">{b.targetGap >= 0 ? "Still to add" : "Above target by"}</p><p className="tabular font-medium">{m(Math.abs(b.targetGap))}</p></div>
                  </div>
                ) : (
                  <p className="mt-4 rounded-lg border bg-paper p-4 text-sm text-muted-foreground">Add material or labor costs before using a target margin. There is no cost base to price against yet.</p>
                )}
                <p className="mt-3 text-xs text-muted-foreground">Bid assumptions are saved on the quote. Changing them in the builder moves this summary; it does not move customer prices.</p>
              </DocSection>
              <DocSection title="By phase">
                <PhaseTable phases={b.phases} m={m} />
              </DocSection>
            </>
          )}

          {doc === "phases" && (
            <>
              <DocSection title="Job phase summary">
                <PhaseTable phases={b.phases} m={m} />
                <div className="mt-4 ml-auto w-full max-w-sm text-sm">
                  <Row label="Selling price before tax" value={m(b.revenue)} strong />
                  <Row label="Direct cost" value={m(b.directCost)} />
                  <Row label="Overhead" value={m(b.overhead)} />
                  <Row label="Lost time allowance" value={m(b.lostTime)} />
                  <Row label="Profit" value={`${m(b.profit)} (${(b.marginBps / 100).toFixed(1)}%)`} strong />
                </div>
              </DocSection>
            </>
          )}

          {doc === "materials" && (
            <>
              <DocSection title="Material list">
                <MaterialTable rows={materials.rows} m={m} showCost />
                <div className="mt-4 ml-auto w-full max-w-sm text-sm">
                  <Row label="Total material cost" value={m(materials.materialCost)} strong />
                  <Row label="Labor" value={`${materials.laborHours} hr · ${m(materials.laborCost)}`} />
                  <Row label="Sell price before tax" value={m(materials.sellTotal)} />
                </div>
              </DocSection>
            </>
          )}

          {doc === "request" && (
            <DocSection title="Request for pricing">
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">Please provide your best pricing on the following materials for this job. We will issue a purchase order once the quote is accepted.</p>
              <div className="mt-5">
                <MaterialTable rows={materials.rows} m={m} blankPrices />
              </div>
              <p className="mt-6 text-sm">Please reply by <span className="inline-block min-w-36 border-b border-dashed border-muted-foreground/50">&nbsp;</span>. Include freight, lead time and any quantity breaks.</p>
            </DocSection>
          )}

          {doc === "po" && (
            <DocSection title="Purchase order">
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">Please supply the following materials for the job above. Reference quote {q.number} on your invoice.</p>
              <div className="mt-5">
                <MaterialTable rows={materials.rows} m={m} showCost />
              </div>
              <div className="mt-4 ml-auto w-full max-w-sm text-sm">
                <Row label="Material total" value={m(materials.materialCost)} strong />
              </div>
              <div className="mt-10 grid gap-8 text-sm sm:grid-cols-2">
                <div><p className="border-t pt-2 text-muted-foreground">Authorized by</p></div>
                <div><p className="border-t pt-2 text-muted-foreground">Date</p></div>
              </div>
            </DocSection>
          )}

          <footer className="mt-8 border-t pt-4 text-xs text-muted-foreground">
            {org.name} · {q.number} · Prepared with {doc === "bid" || doc === "phases" ? "Quoteasily" : "Quoteasily for electrical contractors"}.
          </footer>
        </article>
      </main>
    </div>
  );
}

function DocSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pt-6">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <span className={cn("text-muted-foreground", strong && "font-medium text-foreground")}>{label}</span>
      <span className={cn("tabular text-right", strong && "font-medium")}>{value}</span>
    </div>
  );
}

function PhaseTable({ phases, m }: { phases: { title: string; revenue: number; cost: number; laborCost: number; materialCost: number; laborHours: number; profit: number; marginBps: number }[]; m: (n: number) => string }) {
  if (!phases.length) return <p className="text-sm text-muted-foreground">No priced phases yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b text-xs text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 font-medium">Phase</th>
            <th className="py-2 pr-3 text-right font-medium">Labor hr</th>
            <th className="py-2 pr-3 text-right font-medium">Materials</th>
            <th className="py-2 pr-3 text-right font-medium">Labor</th>
            <th className="py-2 pr-3 text-right font-medium">Selling price</th>
            <th className="py-2 pr-3 text-right font-medium">Direct profit</th>
            <th className="py-2 text-right font-medium">Margin</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {phases.map((p, i) => (
            <tr key={`${p.title}-${i}`}>
              <td className="py-2 pr-3">{p.title || "Untitled phase"}</td>
              <td className="tabular py-2 pr-3 text-right">{p.laborHours}</td>
              <td className="tabular py-2 pr-3 text-right">{m(p.materialCost)}</td>
              <td className="tabular py-2 pr-3 text-right">{m(p.laborCost)}</td>
              <td className="tabular py-2 pr-3 text-right font-medium">{m(p.revenue)}</td>
              <td className="tabular py-2 pr-3 text-right">{m(p.profit)}</td>
              <td className="tabular py-2 text-right">{(p.marginBps / 100).toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MaterialTable({ rows, m, showCost, blankPrices }: { rows: { description: string; unit: string; quantity: number; unitCost: number; extendedCost: number }[]; m: (n: number) => string; showCost?: boolean; blankPrices?: boolean }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">No material lines in this estimate yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="border-b text-xs text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 font-medium">Item</th>
            <th className="py-2 pr-3 text-right font-medium">Qty</th>
            <th className="py-2 pr-3 font-medium">Unit</th>
            {showCost && <><th className="py-2 pr-3 text-right font-medium">Unit cost</th><th className="py-2 text-right font-medium">Extended</th></>}
            {blankPrices && <><th className="py-2 pr-3 text-right font-medium">Your unit price</th><th className="py-2 text-right font-medium">Extended</th></>}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={`${r.description}-${r.unitCost}-${i}`}>
              <td className="py-2 pr-3">{r.description}</td>
              <td className="tabular py-2 pr-3 text-right">{Number(r.quantity.toFixed(4))}</td>
              <td className="py-2 pr-3">{r.unit === "lf" ? "ft" : r.unit}</td>
              {showCost && <><td className="tabular py-2 pr-3 text-right">{m(r.unitCost)}</td><td className="tabular py-2 text-right">{m(r.extendedCost)}</td></>}
              {blankPrices && <><td className="py-2 pr-3"><span className="inline-block min-w-20 border-b border-dashed border-muted-foreground/40">&nbsp;</span></td><td className="py-2 text-right"><span className="inline-block min-w-20 border-b border-dashed border-muted-foreground/40">&nbsp;</span></td></>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
