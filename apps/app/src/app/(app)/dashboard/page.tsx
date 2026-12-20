import Link from "next/link";
import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { cookies } from "next/headers";
import { getTenant } from "@/server/tenant";
import { quotesRepo } from "@/server/repositories/quotes";
import { activityRepo } from "@/server/repositories/activity";
import { Quote } from "@/models/Quote";
import { Invoice } from "@/models/Invoice";
import { Customer } from "@/models/Customer";
import { PriceBookItem } from "@/models/PriceBookItem";
import { GettingStarted } from "@/components/GettingStarted";
import { startHiddenCookie, startProgress } from "@/lib/gettingStarted";
import { scoped } from "@/server/repositories/base";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { StatusBadge } from "@/components/quote/StatusBadge";
import { LinkButton } from "@/components/ui/link-button";
import { money, timeAgo, ACTIVITY_LABEL } from "@/lib/format";
import { QUOTE_STATUSES } from "@/lib/constants";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const t = await getTenant();
  const m = money(t.org);
  const [stats, recent] = await Promise.all([quotesRepo.statusStats(t), activityRepo.recent(t, 8)]);
  const n = (s: keyof typeof stats) => stats[s]?.count ?? 0;
  const pipeline = (stats.sent?.value ?? 0) + (stats.viewed?.value ?? 0);
  const won = n("accepted") + n("invoiced") + n("paid");
  const decided = won + n("declined");
  const ids = recent.map((r) => r.entityId);
  const [qs, invs] = await Promise.all([Quote.find(scoped(t, { _id: { $in: ids } })).select("number").lean(), Invoice.find(scoped(t, { _id: { $in: ids } })).select("number").lean()]);
  // activity covers quotes and invoices; each row links to its own record
  const titles = new Map<string, { number: string; href: string }>([...qs.map((q) => [String(q._id), { number: q.number, href: `/quotes/${q._id}` }] as const), ...invs.map((i) => [String(i._id), { number: i.number, href: `/invoices/${i._id}` }] as const)]);
  const total = QUOTE_STATUSES.reduce((a, s) => a + n(s), 0);
  // viewers can't do the setup steps, so they never see the checklist
  const hidden = t.role === "viewer" || (await cookies()).has(startHiddenCookie(t.orgId));
  // onboarding seeds the price book from trade packs, so only items added or edited after signup count as "set"
  const pricesSince = new Date(+(t.org.createdAt ?? 0) + 60_000);
  const [hasPrices, hasCustomer, hasInvoice] = hidden ? [] : await Promise.all([PriceBookItem.exists(scoped(t, { updatedAt: { $gt: pricesSince } })), Customer.exists(scoped(t)), Invoice.exists(scoped(t, { status: { $ne: "void" } }))]);
  const start = hidden ? null : startProgress({ hasLogo: !!t.org.logoUrl, hasPrices: !!hasPrices, hasCustomer: !!hasCustomer, hasQuote: total > 0, hasSent: total > n("draft"), hasInvoice: !!hasInvoice });
  const showStart = !!start && !start.complete;

  return (
    <>
      <PageHeader title="Dashboard" description={t.org.name} actions={t.role !== "viewer" ? <LinkButton variant="accent" href="/quotes/new" className="md:hidden">New quote</LinkButton> : undefined} />
      <PageBody>
        {showStart && <GettingStarted progress={start} orgId={t.orgId} />}
        {total === 0 ? (showStart ? null :
          <EmptyState icon={<FileText className="size-8" />} title="No quotes yet" body="Build your first electrical quote on your phone in a few minutes, then send it before you leave the job." action={t.role !== "viewer" ? <LinkButton variant="accent" href="/quotes/new">Create a quote</LinkButton> : undefined} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <section className="col-span-2 flex flex-col rounded-xl border border-sidebar-border bg-sidebar p-6 text-white lg:row-span-2">
                <p className="flex items-center gap-2 text-sm text-sidebar-foreground"><span className="size-2 rounded-full bg-accent" aria-hidden />Open pipeline</p>
                <p className="tabular mt-4 text-4xl font-medium md:text-5xl">{m(pipeline)}</p>
                <p className="mt-2 text-sm text-sidebar-foreground">{n("sent") + n("viewed")} quotes sent and waiting on the customer</p>
                <div className="mt-6 flex flex-wrap items-center gap-2 lg:mt-auto lg:pt-6">
                  <LinkButton href="/quotes?status=viewed" className="bg-white text-[#0f1729] hover:bg-white/90">Follow up on viewed quotes</LinkButton>
                  <LinkButton href="/quotes" variant="ghost" className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-white">All quotes</LinkButton>
                </div>
              </section>
              {[
                ["Won", m((stats.accepted?.value ?? 0) + (stats.invoiced?.value ?? 0) + (stats.paid?.value ?? 0)), `${won} accepted`, "/quotes?status=accepted"],
                ["Win rate", decided ? `${Math.round((won / decided) * 100)}%` : "—", `of ${decided} decided`, "/quotes"],
                ["Viewed", String(n("viewed")), "opened, no reply yet", "/quotes?status=viewed"],
                ["Drafts", String(n("draft")), "not sent yet", "/quotes?status=draft"],
              ].map(([label, value, sub, href]) => (
                <Link key={label} href={href} className="pressable rounded-xl border bg-card p-5 outline-none hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring">
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <p className="tabular mt-3 text-2xl font-medium">{value}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
                </Link>
              ))}
            </div>
            <div className="grid gap-4 md:grid-cols-[2fr_3fr]">
              <section className="rounded-xl border bg-card p-4">
                <h2 className="font-medium">Quotes by status</h2>
                <ul className="mt-3 divide-y">
                  {QUOTE_STATUSES.filter((s) => n(s) > 0).map((s) => (
                    <li key={s}><Link href={`/quotes?status=${s}`} className="flex h-11 items-center justify-between text-sm"><StatusBadge status={s} /><span className="tabular">{n(s)} · {m(stats[s]?.value ?? 0)}</span></Link></li>
                  ))}
                </ul>
              </section>
              <section className="rounded-xl border bg-card p-4">
                <h2 className="font-medium">Recent activity</h2>
                <ul className="mt-3 divide-y">
                  {recent.map((a) => {
                    const q = titles.get(String(a.entityId));
                    return (
                      <li key={String(a._id)} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        {q ? <Link href={q.href} className="min-w-0 truncate"><span className="font-medium">{q.number}</span> {ACTIVITY_LABEL[a.action] ?? a.action}</Link>
                          : <span className="min-w-0 truncate text-muted-foreground">Deleted item {ACTIVITY_LABEL[a.action] ?? a.action}</span>}
                        <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.createdAt)}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          </>
        )}
      </PageBody>
    </>
  );
}
