import type { Metadata } from "next";
import { BookOpen, Search } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { priceBookRepo, } from "@/server/repositories/priceBook";
import { plain } from "@/server/repositories/base";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { Pagination } from "@/components/layout/Pagination";
import { PriceBookClient } from "./PriceBookClient";

export const metadata: Metadata = { title: "Price book" };

export default async function PriceBookPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const t = await getTenant();
  const sp = await searchParams;
  const { items, page, pages, total } = await priceBookRepo.list(t, { q: sp.q, page: Number(sp.page), limit: 50 });
  return (
    <>
      <PageHeader title="Price book" description="Your materials, labor and services with cost and sell price" />
      <PageBody>
        <form className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
          <input name="q" defaultValue={sp.q} placeholder="Search items, categories or SKU" className="h-11 w-full rounded-lg border bg-card pr-3 pl-9" />
        </form>
        <PriceBookClient items={plain(items)} currency={t.org.currency ?? "USD"} locale={t.org.locale ?? "en-US"} defaultMarkupBps={t.org.defaultMarkupBps ?? 2000} canEdit={t.role !== "viewer"} canDelete={t.role === "owner" || t.role === "admin"} />
        {items.length === 0 && <EmptyState icon={<BookOpen className="size-8" />} title={sp.q ? "No matches" : "Your price book is empty"} body="Add items one by one or import a CSV with name, unit, unitCost, unitPrice, taxable and category columns." />}
        <Pagination page={page} pages={pages} total={total} params={{ q: sp.q }} />
      </PageBody>
    </>
  );
}
