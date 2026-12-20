import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { invoicesRepo } from "@/server/repositories/invoices";
import { customersRepo } from "@/server/repositories/customers";
import { quotesRepo } from "@/server/repositories/quotes";
import { balanceOf } from "@/server/services/invoices";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { InvoiceStatusBadge } from "@/components/InvoiceStatusBadge";
import { LinkButton } from "@/components/ui/link-button";
import { UNIT_LABEL } from "@/components/quote/types";
import { money } from "@/lib/format";
import { lineTotal } from "@/lib/money/totals";
import { PAYMENT_METHODS, type InvoiceStatus, type PaymentMethod, type Unit } from "@/lib/constants";
import { InvoicePanel } from "./InvoicePanel";

export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTenant();
  const inv = await invoicesRepo.get(t, id);
  if (!inv) notFound();
  const [customer, payments, quote] = await Promise.all([
    inv.customerId ? customersRepo.get(t, String(inv.customerId)) : null,
    invoicesRepo.payments(t, id),
    inv.quoteId || inv.voidedQuoteId ? quotesRepo.get(t, String(inv.quoteId ?? inv.voidedQuoteId)) : null,
  ]);
  const m = money(t.org);
  const fmt = (d?: Date | null) => d?.toLocaleDateString(t.org.locale ?? "en-US", { dateStyle: "medium", timeZone: t.org.timezone ?? undefined });
  const totals = inv.totals!;
  const canAdmin = t.role === "owner" || t.role === "admin";

  return (
    <>
      <PageHeader title={inv.number} description={inv.title ?? undefined}
        actions={<LinkButton variant="outline" href={`/api/invoices/${id}/pdf?download`} prefetch={false}><Download /> PDF</LinkButton>} />
      <PageBody className="grid items-start md:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-4">
          <section className="grid grid-cols-2 gap-4 rounded-xl border bg-card p-4 text-sm sm:grid-cols-4">
            <div><p className="text-muted-foreground">Status</p><InvoiceStatusBadge status={inv.status as InvoiceStatus} className="mt-1" /></div>
            <div><p className="text-muted-foreground">Bill to</p><p className="mt-1 truncate">{customer ? <Link href={`/customers/${customer._id}`} className="hover:underline">{customer.name}</Link> : "—"}</p></div>
            <div><p className="text-muted-foreground">Due</p><p className="mt-1">{fmt(inv.dueDate) ?? "—"}</p></div>
            <div><p className="text-muted-foreground">From quote</p><p className="mt-1">{quote ? <Link href={`/quotes/${quote._id}`} className="hover:underline">{quote.number}</Link> : "—"}</p></div>
          </section>

          {inv.sections.map((s) => (
            <section key={String(s._id)} className="overflow-hidden rounded-xl border bg-card">
              <h2 className="border-b px-4 py-3 font-medium">{s.title}</h2>
              <ul className="divide-y">
                {s.items.map((i) => (
                  <li key={String(i._id)} className="flex justify-between gap-4 px-4 py-3 text-sm">
                    <div className="min-w-0"><p>{i.description}</p><p className="tabular text-muted-foreground">{Number(i.qty.toFixed(2))} {UNIT_LABEL[i.unit as Unit]} × {m(i.unitPrice)}</p></div>
                    <p className="tabular shrink-0 font-medium">{m(lineTotal(i))}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <section className="rounded-xl border bg-card p-4">
            <dl className="tabular space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{m(totals.subtotal ?? 0)}</dd></div>
              {(totals.discount ?? 0) > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Discount</dt><dd>-{m(totals.discount ?? 0)}</dd></div>}
              {(inv.taxRateBps ?? 0) > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Tax ({(inv.taxRateBps ?? 0) / 100}%)</dt><dd>{m(totals.tax ?? 0)}</dd></div>}
              <div className="flex justify-between border-t pt-2 text-base font-medium"><dt>Total</dt><dd>{m(totals.total ?? 0)}</dd></div>
            </dl>
          </section>
        </div>

        <InvoicePanel
          id={id} status={inv.status as InvoiceStatus} canEdit={t.role !== "viewer"} canAdmin={canAdmin} currency={t.org.currency ?? "USD"} locale={t.org.locale ?? "en-US"}
          total={totals.total ?? 0} amountPaid={inv.amountPaid ?? 0} balance={balanceOf(inv)} sentAt={fmt(inv.sentAt)} customerEmail={customer?.email ?? ""}
          payments={payments.map((p) => ({ id: String(p._id), amount: p.amount ?? 0, method: PAYMENT_METHODS[p.method as PaymentMethod] ?? "Other", date: fmt(p.paidAt) ?? "", note: p.note ?? "" }))}
        />
      </PageBody>
    </>
  );
}
