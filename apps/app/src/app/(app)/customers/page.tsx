import Link from "next/link";
import type { Metadata } from "next";
import { Search, Users } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { customersRepo } from "@/server/repositories/customers";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { Pagination } from "@/components/layout/Pagination";
import { AddCustomerButton } from "./AddCustomerButton";
import { CustomerImportButton } from "./CustomerImportButton";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const t = await getTenant();
  const sp = await searchParams;
  const { items, page, pages, total } = await customersRepo.list(t, { q: sp.q, page: Number(sp.page) });
  return (
    <>
      <PageHeader title="Customers" description="The people and companies you quote for." actions={<><CustomerImportButton canEdit={t.role !== "viewer"} /><AddCustomerButton canEdit={t.role !== "viewer"} /></>} />
      <PageBody>
        <form className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
          <input name="q" defaultValue={sp.q} placeholder="Search name, email, phone or company" className="h-11 w-full rounded-lg border bg-card pr-3 pl-9" />
        </form>
        {items.length === 0 ? (
          <EmptyState icon={<Users className="size-8" />} title={sp.q ? "No matches" : "No customers yet"} body={sp.q ? "Try a different search." : "Add a customer here, or right from the quote builder."} action={!sp.q ? <AddCustomerButton canEdit={t.role !== "viewer"} /> : undefined} />
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {items.map((c) => (
              <li key={String(c._id)}>
                <Link href={`/customers/${c._id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 active:bg-muted">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="truncate text-sm text-muted-foreground">{[c.company, c.phone, c.email].filter(Boolean).join(" · ") || "No contact details"}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={page} pages={pages} total={total} params={{ q: sp.q }} />
      </PageBody>
    </>
  );
}
