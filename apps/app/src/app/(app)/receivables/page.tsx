import Link from "next/link";
import type { Metadata } from "next";
import { Download, Receipt } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { buildAging, AGE_LABELS } from "@/server/services/receivables";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { LinkButton } from "@/components/ui/link-button";
import { PrintPageButton } from "@/components/PrintPageButton";
import { InvoiceStatusBadge } from "@/components/InvoiceStatusBadge";
import { money } from "@/lib/format";
import { AGE_BUCKETS } from "@/lib/finance";
import type { InvoiceStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Receivables" };

const SORTS = { balance: "Largest balance", name: "Customer name", oldest: "Oldest invoice" } as const;
type Sort = keyof typeof SORTS;

export default async function ReceivablesPage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string }> }) {
  const t = await getTenant();
  const sp = await searchParams;
  const sort: Sort = sp.sort && sp.sort in SORTS ? (sp.sort as Sort) : "balance";
  const q = (sp.q ?? "").slice(0, 100);
  const aging = await buildAging(t, t.org, { q, sort });
  const m = money(t.org);
  const canExport = t.role === "owner" || t.role === "admin";
  const fmt = (d?: Date | null) => d?.toLocaleDateString(t.org.locale ?? "en-US", { dateStyle: "medium", timeZone: t.org.timezone ?? undefined }) ?? "—";
  const exportHref = `/api/export/receivables?${new URLSearchParams({ q, sort }).toString()}`;

  return (
    <>
      <PageHeader title="Receivables" description="Who owes you, how old each invoice is, and a statement ready to send."
        actions={(
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {canExport && <LinkButton variant="outline" href={exportHref} prefetch={false}><Download /> Export CSV</LinkButton>}
            <PrintPageButton label="Print aging" />
          </div>
        )} />
      <PageBody>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 print:grid-cols-5">
          {[
            ["Outstanding", aging.totals.total, "open invoice balance"],
            ["Overdue", aging.totals.overdue, aging.totals.overdue > 0 ? "past the due date" : "nothing past due"],
            ["Current", aging.totals.current, "not due yet"],
            ["1–30 days late", aging.totals.d1_30, "oldest bucket first"],
            ["Finance charges", aging.terms.enabled ? aging.totals.financeCharge : 0, aging.terms.enabled ? "for open invoices" : "turn on in Settings"],
          ].map(([label, value, sub]) => (
            <div key={label as string} className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="tabular mt-2 text-xl font-medium">{typeof value === "number" ? m(value) : value}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">{sub}</p>
            </div>
          ))}
        </div>

        <form className="flex flex-wrap items-end gap-2 print:hidden" method="get">
          <div className="min-w-48 flex-1">
            <label htmlFor="recv-q" className="sr-only">Search customers</label>
            <input id="recv-q" name="q" defaultValue={q} placeholder="Search customer, invoice or job" className="h-11 w-full rounded-lg border bg-card px-3" />
          </div>
          <div>
            <label htmlFor="recv-sort" className="sr-only">Sort</label>
            <select id="recv-sort" name="sort" defaultValue={sort} className="h-11 rounded-lg border bg-card px-3">
              {(Object.keys(SORTS) as Sort[]).map((k) => <option key={k} value={k}>{SORTS[k]}</option>)}
            </select>
          </div>
          <button type="submit" className="h-11 rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted">Apply</button>
          {(q || sort !== "balance") && <Link href="/receivables" className="flex h-11 items-center px-2 text-sm text-muted-foreground hover:text-foreground">Clear</Link>}
        </form>

        {aging.customers.length === 0 ? (
          <EmptyState icon={<Receipt className="size-8" />} title={q ? "No matching receivables" : "Nothing outstanding"}
            body={q ? "Try a different customer name, invoice number or job title." : "When you send an invoice from an accepted quote, unpaid balances show here by customer and age."}
            action={!q ? <LinkButton variant="outline" href="/invoices">See invoices</LinkButton> : <LinkButton variant="outline" href="/receivables">Clear search</LinkButton>} />
        ) : (
          <>
            <section className="overflow-x-auto rounded-xl border bg-card">
              <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                <h2 className="font-medium">Aging by customer</h2>
                <p className="text-xs text-muted-foreground">As of {fmt(aging.asOf)}</p>
              </div>
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b bg-paper text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Customer</th>
                    {AGE_BUCKETS.map((b) => <th key={b} className="px-3 py-2.5 text-right font-medium">{AGE_LABELS[b]}</th>)}
                    <th className="px-3 py-2.5 text-right font-medium">Total</th>
                    {aging.terms.enabled && <th className="px-4 py-2.5 text-right font-medium">Finance charge</th>}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {aging.customers.map((g) => (
                    <tr key={g.customerId ?? "none"} className="align-top">
                      <td className="px-4 py-3">
                        {g.customerId ? <Link href={`/receivables/${g.customerId}`} className="font-medium hover:underline">{g.customerName}</Link> : <span className="font-medium">{g.customerName}</span>}
                        <p className="mt-0.5 text-xs text-muted-foreground">{g.invoiceCount} invoice{g.invoiceCount === 1 ? "" : "s"} · oldest due {fmt(g.oldestDue)}</p>
                      </td>
                      <td className="tabular px-3 py-3 text-right">{m(g.current)}</td>
                      <td className={cn("tabular px-3 py-3 text-right", g.d1_30 > 0 && "text-warning")}>{m(g.d1_30)}</td>
                      <td className={cn("tabular px-3 py-3 text-right", g.d31_60 > 0 && "text-warning")}>{m(g.d31_60)}</td>
                      <td className={cn("tabular px-3 py-3 text-right", g.d61_90 > 0 && "text-destructive")}>{m(g.d61_90)}</td>
                      <td className={cn("tabular px-3 py-3 text-right", g.d91plus > 0 && "text-destructive")}>{m(g.d91plus)}</td>
                      <td className="tabular px-3 py-3 text-right font-medium">{m(g.total)}</td>
                      {aging.terms.enabled && <td className="tabular px-4 py-3 text-right">{m(g.financeCharge)}</td>}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t bg-paper font-medium">
                  <tr>
                    <td className="px-4 py-3">All customers</td>
                    <td className="tabular px-3 py-3 text-right">{m(aging.totals.current)}</td>
                    <td className="tabular px-3 py-3 text-right">{m(aging.totals.d1_30)}</td>
                    <td className="tabular px-3 py-3 text-right">{m(aging.totals.d31_60)}</td>
                    <td className="tabular px-3 py-3 text-right">{m(aging.totals.d61_90)}</td>
                    <td className="tabular px-3 py-3 text-right">{m(aging.totals.d91plus)}</td>
                    <td className="tabular px-3 py-3 text-right">{m(aging.totals.total)}</td>
                    {aging.terms.enabled && <td className="tabular px-4 py-3 text-right">{m(aging.totals.financeCharge)}</td>}
                  </tr>
                </tfoot>
              </table>
            </section>

            <section className="overflow-hidden rounded-xl border bg-card">
              <div className="border-b px-4 py-3">
                <h2 className="font-medium">Open invoices</h2>
                <p className="text-xs text-muted-foreground">Tap an invoice to record a payment or send it again.</p>
              </div>
              <ul className="divide-y">
                {aging.rows.map((r) => (
                  <li key={r.invoiceId}>
                    <Link href={`/invoices/${r.invoiceId}`} className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/50 active:bg-muted">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{r.customerName} · {r.number}</p>
                        <p className="truncate text-sm text-muted-foreground">{r.title || "Untitled"} · due {fmt(r.dueDate)}{r.daysPastDue > 0 ? ` · ${r.daysPastDue} days late` : ""}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="tabular font-medium">{m(r.balance)}</span>
                        <InvoiceStatusBadge status={r.status as InvoiceStatus} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
        <p className="text-xs text-muted-foreground print:hidden">
          Open an invoice to record a payment. Set finance-charge terms in <Link href="/settings/business" className="underline">Settings, Receivables &amp; statements</Link>.
        </p>
      </PageBody>
    </>
  );
}
