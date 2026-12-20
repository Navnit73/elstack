import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { buildStatement } from "@/server/services/receivables";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { LinkButton } from "@/components/ui/link-button";
import { PrintPageButton } from "@/components/PrintPageButton";
import { money } from "@/lib/format";
import { AGE_LABELS } from "@/server/services/receivables";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { dateKeyInTz, monthStartKeyInTz, zonedDayStart, zonedDayEnd } from "@/lib/finance";

export const metadata: Metadata = { title: "Statement" };

const isDateKey = (s: string | undefined): s is string => {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const parsed = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === s;
};

export default async function StatementPage({ params, searchParams }: { params: Promise<{ customerId: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const { customerId } = await params;
  const sp = await searchParams;
  const t = await getTenant();
  const now = new Date();
  const tz = t.org.timezone ?? "UTC";
  let fromKey = isDateKey(sp.from) ? sp.from : monthStartKeyInTz(now, tz);
  let toKey = isDateKey(sp.to) ? sp.to : dateKeyInTz(now, tz);
  if (fromKey > toKey) [fromKey, toKey] = [toKey, fromKey];
  const from = zonedDayStart(fromKey, tz);
  const to = zonedDayEnd(toKey, tz);
  const statement = await buildStatement(t, t.org, customerId, { from, to, asOf: now });
  if (!statement) notFound();
  const m = money(t.org);
  const fmt = (d?: Date | null) => d?.toLocaleDateString(t.org.locale ?? "en-US", { dateStyle: "medium", timeZone: tz }) ?? "—";
  const c = statement.customer;

  return (
    <>
      <PageHeader title="Statement" description={`${c.name} · ${fmt(from)} – ${fmt(to)}`}
        actions={(
          <div className="flex items-center gap-2 print:hidden">
            <Link href="/receivables" className="flex h-11 items-center gap-1.5 px-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Receivables</Link>
            <LinkButton variant="outline" href={`/customers/${c.id}`}>Customer</LinkButton>
            <PrintPageButton label="Print statement" />
          </div>
        )} />
      <PageBody>
        <form className="flex flex-wrap items-end gap-2 print:hidden" method="get">
          <div>
            <label htmlFor="stmt-from" className="block text-xs text-muted-foreground">From</label>
            <input id="stmt-from" type="date" name="from" defaultValue={fromKey} className="h-11 rounded-lg border bg-card px-3" />
          </div>
          <div>
            <label htmlFor="stmt-to" className="block text-xs text-muted-foreground">To</label>
            <input id="stmt-to" type="date" name="to" defaultValue={toKey} className="h-11 rounded-lg border bg-card px-3" />
          </div>
          <button type="submit" className="h-11 rounded-lg border bg-card px-4 text-sm font-medium hover:bg-muted">Update period</button>
        </form>

        <article className="rounded-xl border bg-card p-5 sm:p-8 print:border-0 print:p-0">
          <header className="flex flex-wrap items-start justify-between gap-6 border-b pb-6">
            <div>
              <p className="text-lg font-semibold">{t.org.name}</p>
              {t.org.phone && <p className="text-sm text-muted-foreground">{t.org.phone}</p>}
              {t.org.email && <p className="text-sm text-muted-foreground">{t.org.email}</p>}
              {t.org.licenseNumber && <p className="text-sm text-muted-foreground">License {t.org.licenseNumber}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Statement of account</p>
              <p className="mt-1 text-lg font-medium">{c.name}</p>
              {c.company && <p className="text-sm text-muted-foreground">{c.company}</p>}
              {c.address && <p className="text-sm text-muted-foreground">{c.address}</p>}
              <p className="mt-1 text-sm text-muted-foreground">Statement date {fmt(now)}</p>
              <p className="text-sm text-muted-foreground">Activity {fmt(from)} – {fmt(to)}</p>
            </div>
          </header>

          <div className="grid grid-cols-2 gap-4 border-b py-5 sm:grid-cols-4 print:grid-cols-4">
            {[
              ["Total due", m(statement.totalDue), true],
              ["Open invoice balance", m(statement.openBalance)],
              [statement.terms.enabled ? statement.terms.caption : "Finance charges", statement.terms.enabled ? m(statement.financeChargeTotal) : "Off"],
              ["Payments in period", m(statement.paymentsTotal)],
            ].map(([label, value, strong]) => (
              <div key={label as string}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className={`tabular mt-1 text-xl font-medium ${strong ? "text-foreground" : ""}`}>{value}</p>
              </div>
            ))}
          </div>

          {statement.terms.enabled && (
            <p className="mt-4 rounded-lg bg-paper px-3 py-2 text-xs leading-5 text-muted-foreground">
              {statement.terms.caption}: {(statement.terms.monthlyBps / 100).toFixed(2)}% per month on the unpaid balance after {statement.terms.graceDays} days past due. Calculated per invoice as of the statement date. Paying the total due avoids further charges.
            </p>
          )}

          <section className="pt-6">
            <h2 className="mb-3 font-medium">Open invoices</h2>
            {statement.rows.length === 0 ? <p className="text-sm text-muted-foreground">Nothing due at this time.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b text-xs text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Invoice</th>
                      <th className="py-2 pr-3 font-medium">Due</th>
                      <th className="py-2 pr-3 text-right font-medium">Days late</th>
                      <th className="py-2 pr-3 font-medium">Aging</th>
                      <th className="py-2 pr-3 text-right font-medium">Total</th>
                      <th className="py-2 pr-3 text-right font-medium">Paid</th>
                      <th className="py-2 pr-3 text-right font-medium">Balance</th>
                      {statement.terms.enabled && <th className="py-2 text-right font-medium">{statement.terms.caption}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {statement.rows.map((r) => (
                      <tr key={r.invoiceId}>
                        <td className="py-2.5 pr-3"><Link href={`/invoices/${r.invoiceId}`} className="font-medium hover:underline print:no-underline">{r.number}</Link><span className="block text-xs text-muted-foreground">{r.title}</span></td>
                        <td className="py-2.5 pr-3">{fmt(r.dueDate)}</td>
                        <td className="tabular py-2.5 pr-3 text-right">{Math.max(0, r.daysPastDue)}</td>
                        <td className="py-2.5 pr-3">{AGE_LABELS[r.bucket]}</td>
                        <td className="tabular py-2.5 pr-3 text-right">{m(r.total)}</td>
                        <td className="tabular py-2.5 pr-3 text-right">{m(r.amountPaid)}</td>
                        <td className="tabular py-2.5 pr-3 text-right font-medium">{m(r.balance)}</td>
                        {statement.terms.enabled && <td className="tabular py-2.5 text-right">{m(r.financeCharge)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="pt-6">
            <h2 className="mb-3 font-medium">Payments received {fmt(from)} – {fmt(to)}</h2>
            {statement.payments.length === 0 ? <p className="text-sm text-muted-foreground">No payments recorded in this period.</p> : (
              <ul className="divide-y rounded-lg border">
                {statement.payments.map((p) => (
                  <li key={p.paymentId} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <span>{fmt(p.paidAt)} · {PAYMENT_METHODS[p.method as PaymentMethod] ?? "Other"}{p.invoiceNumber ? ` · ${p.invoiceNumber}` : ""}{p.note ? ` · ${p.note}` : ""}</span>
                    <span className="tabular font-medium">{m(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <footer className="mt-8 border-t pt-4 text-sm text-muted-foreground">
            <p>Please pay {m(statement.totalDue)} directly to {t.org.name}. Payments are recorded on the invoices listed above.</p>
            <Link href={`/customers/${c.id}`} className="mt-3 inline-block text-sm font-medium text-primary hover:underline print:hidden">View customer</Link>
          </footer>
        </article>
      </PageBody>
    </>
  );
}
