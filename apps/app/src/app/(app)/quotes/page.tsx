import Link from "next/link";
import type { Metadata } from "next";
import { FileText, Search } from "lucide-react";
import { getTenant } from "@/server/tenant";
import { quotesRepo } from "@/server/repositories/quotes";
import { Membership } from "@/models/Membership";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { StatusBadge } from "@/components/quote/StatusBadge";
import { LinkButton } from "@/components/ui/link-button";
import { Pagination } from "@/components/layout/Pagination";
import { money, timeAgo } from "@/lib/format";
import { QUOTE_STATUSES, type QuoteStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Quotes" };

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const t = await getTenant();
  const sp = await searchParams;
  const status = QUOTE_STATUSES.includes(sp.status as QuoteStatus) ? (sp.status as QuoteStatus) : undefined;
  const [{ items, page, pages, total }, teamSize] = await Promise.all([quotesRepo.list(t, { status, q: sp.q, page: Number(sp.page) }), Membership.countDocuments({ organizationId: t.orgId })]);
  const m = money(t.org);
  const filters = ["all", "draft", "sent", "viewed", "accepted", "declined", "expired"] as const;

  return (
    <>
      <PageHeader title="Quotes" actions={t.role !== "viewer" ? <LinkButton variant="accent" href="/quotes/new">New quote</LinkButton> : undefined} />
      <PageBody>
        <form className="relative">
          <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground" />
          <input name="q" defaultValue={sp.q} placeholder="Search by title or number" className="h-11 w-full rounded-lg border bg-card pr-3 pl-9" />
          {status && <input type="hidden" name="status" value={status} />}
        </form>
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Filter by status">
          {filters.map((f) => {
            const on = (f === "all" && !status) || f === status;
            return (
              <Link key={f} href={f === "all" ? `/quotes${sp.q ? `?q=${encodeURIComponent(sp.q)}` : ""}` : `/quotes?status=${f}${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`}
                className={cn("flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm capitalize", on ? "border-primary bg-primary-soft font-medium text-primary" : "bg-card text-muted-foreground")}>{f}</Link>
            );
          })}
        </nav>
        {items.length === 0 ? (
          <EmptyState icon={<FileText className="size-8" />} title={sp.q || status ? "No matching quotes" : "No quotes yet"} body={sp.q || status ? "Try another search or filter." : "Your quotes will show up here."}
            action={!sp.q && !status && t.role !== "viewer" ? <LinkButton variant="accent" href="/quotes/new">Create a quote</LinkButton> : undefined} />
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {items.map((q) => {
              const customer = q.customerId as unknown as { name?: string } | undefined;
              const author = q.createdBy as unknown as { name?: string; email?: string } | undefined;
              const by = teamSize > 1 && author ? ` · by ${(author.name || author.email || "").split(/[\s@]/)[0]}` : ""; // who wrote it, once there is a team
              return (
                <li key={String(q._id)}>
                  <Link href={`/quotes/${q._id}`} className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 active:bg-muted">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{q.title}</p>
                      <p className="truncate text-sm text-muted-foreground">{q.number} · {customer?.name ?? "No customer"}{by} · {timeAgo(q.updatedAt)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tabular font-medium">{m(q.totals?.total ?? 0)}</span>
                      <StatusBadge status={q.status as QuoteStatus} />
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
