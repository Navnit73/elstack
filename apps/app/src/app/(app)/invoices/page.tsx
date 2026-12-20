import Link from "next/link";
import type { Metadata } from "next";
import { Receipt, Search } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { invoicesRepo } from "@/server/repositories/invoices";
import { balanceOf } from "@/server/services/invoices";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { InvoiceStatusBadge } from "@/components/InvoiceStatusBadge";
import { LinkButton } from "@/components/ui/link-button";
import { Pagination } from "@/components/layout/Pagination";
import { money } from "@/lib/format";
import { INVOICE_STATUSES, type InvoiceStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Invoices" };

const FILTERS: [InvoiceStatus | "all", string][] = [["all", "All"], ["draft", "Not sent"], ["sent", "Unpaid"], ["partially_paid", "Partly paid"], ["paid", "Paid"], ["void", "Void"]];

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const t = await getTenant();
  const sp = await searchParams;
  const status = INVOICE_STATUSES.includes(sp.status as InvoiceStatus) ? (sp.status as InvoiceStatus) : undefined;
  const { items, page, pages, total } = await invoicesRepo.list(t, { status, q: sp.q, page: Number(sp.page) });
  const m = money(t.org);
  const fmt = (d?: Date | null) => d?.toLocaleDateString(t.org.locale ?? "en-US", { dateStyle: "medium" });
  const qs = (f: string) => `/invoices?${new URLSearchParams(Object.entries({ status: f === "all" ? "" : f, q: sp.q ?? "" }).filter(([, v]) => v))}`;

  return (
    <>
      <PageHeader title="Invoices" description="Invoices from accepted quotes. Record payments as they come in." />
      <PageBody>
        <form className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
          <input name="q" defaultValue={sp.q} placeholder="Search by title or number" className="h-11 w-full rounded-lg border bg-card pr-3 pl-9" />
          {status && <input type="hidden" name="status" value={status} />}
        </form>
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Filter by status">
          {FILTERS.map(([f, label]) => {
            const on = (f === "all" && !status) || f === status;
            return <Link key={f} href={qs(f)} className={cn("flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm", on ? "border-primary bg-primary-soft font-medium text-primary" : "bg-card text-muted-foreground")}>{label}</Link>;
          })}
        </nav>
        {items.length === 0 ? (
          <EmptyState icon={<Receipt className="size-8" />} title={sp.q || status ? "No matching invoices" : "No invoices yet"}
            body={sp.q || status ? "Try another search or filter." : "When a customer accepts a quote, open it and tap Create invoice."}
            action={!sp.q && !status ? <LinkButton variant="outline" href="/quotes?status=accepted">See accepted quotes</LinkButton> : undefined} />
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {items.map((i) => {
              const customer = i.customerId as unknown as { name?: string } | undefined;
              const due = balanceOf(i);
              return (
                <li key={String(i._id)}>
                  <Link href={`/invoices/${i._id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 active:bg-muted">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{i.title}</p>
                      <p className="truncate text-sm text-muted-foreground">{i.number} · {customer?.name ?? "No customer"}{i.dueDate && i.status !== "paid" && i.status !== "void" ? ` · due ${fmt(i.dueDate)}` : ""}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tabular font-medium">{m(i.status === "paid" || i.status === "void" ? i.totals?.total ?? 0 : due)}</span>
                      <InvoiceStatusBadge status={i.status as InvoiceStatus} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination page={page} pages={pages} total={total} params={{ status, q: sp.q }} />
      </PageBody>
    </>
  );
}
