import Link from "next/link";
import { notFound } from "next/navigation";
import { getTenant } from "@/server/tenant";
import { customersRepo } from "@/server/repositories/customers";
import { quotesRepo } from "@/server/repositories/quotes";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { CustomerForm } from "@/components/CustomerForm";
import { StatusBadge } from "@/components/quote/StatusBadge";
import { LinkButton } from "@/components/ui/link-button";
import { money } from "@/lib/format";
import type { QuoteStatus } from "@/lib/constants";
import { DeleteCustomer } from "./DeleteCustomer";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTenant();
  const c = await customersRepo.get(t, id);
  if (!c) notFound();
  const { items } = await quotesRepo.list(t, { customerId: id });
  const a = c.addresses?.[0];
  const m = money(t.org);
  return (
    <>
      <PageHeader title={c.name} description={c.company ?? undefined} actions={t.role !== "viewer" ? <LinkButton variant="accent" href={`/quotes/new?customer=${id}`}>New quote</LinkButton> : undefined} />
      <PageBody className="grid md:grid-cols-[3fr_2fr]">
        <section className="rounded-xl border bg-card p-4 md:p-6">
          <CustomerForm id={id} defaults={{ name: c.name, email: c.email ?? "", phone: c.phone ?? "", company: c.company ?? "", notes: c.notes ?? "", address: { line1: a?.line1 ?? "", city: a?.city ?? "", region: a?.region ?? "", postalCode: a?.postalCode ?? "" } }} />
          <div className="mt-6 border-t pt-4"><DeleteCustomer id={id} /></div>
        </section>
        <section>
          <h2 className="mb-2 font-medium">Quotes</h2>
          {items.length === 0 ? <p className="text-sm text-muted-foreground">No quotes for this customer yet.</p> : (
            <ul className="divide-y rounded-xl border bg-card">
              {items.map((q) => (
                <li key={String(q._id)}>
                  <Link href={`/quotes/${q._id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/50 active:bg-muted">
                    <span className="min-w-0 truncate"><span className="font-medium">{q.number}</span> {q.title}</span>
                    <span className="flex shrink-0 items-center gap-2"><span className="tabular">{m(q.totals?.total ?? 0)}</span><StatusBadge status={q.status as QuoteStatus} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </PageBody>
    </>
  );
}
