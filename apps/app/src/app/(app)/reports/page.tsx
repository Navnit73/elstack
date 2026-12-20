import Link from "next/link";
import type { Metadata } from "next";
import { getTenant } from "@/server/tenant";
import { can } from "@/lib/limits";
import { UpgradeState } from "@/components/UpgradeState";
import { buildReport } from "@/server/services/reports";
import { PageBody, PageHeader, EmptyState } from "@/components/layout/Page";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RevenueChart } from "./RevenueChart";

export const metadata: Metadata = { title: "Reports" };

const DAY = 86_400_000;
const PERIODS = { "30d": "Last 30 days", "90d": "Last 90 days", ytd: "This year", "12m": "Last 12 months" } as const;
type Period = keyof typeof PERIODS;

function rangeOf(p: Period, now: Date) {
  if (p === "ytd") return { from: new Date(now.getFullYear(), 0, 1), to: now };
  const days = p === "30d" ? 30 : p === "90d" ? 90 : 365;
  return { from: new Date(now.getTime() - days * DAY), to: now };
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const t = await getTenant();
  if (t.role !== "owner" && t.role !== "admin") {
    return (
      <>
        <PageHeader title="Reports" />
        <PageBody><EmptyState title="Reports are for owners and admins" body="Ask an owner or admin if you need these numbers." /></PageBody>
      </>
    );
  }
  if (!can(t.org.subscription, "reports")) {
    return (
      <>
        <PageHeader title="Reports" />
        <PageBody><UpgradeState title="Reports come with the Team plan" body="See win rate, revenue and results per person. Upgrade to Team to turn them on." /></PageBody>
      </>
    );
  }
  const sp = await searchParams;
  const period: Period = sp.period && sp.period in PERIODS ? (sp.period as Period) : "30d";
  const now = new Date();
  const { from, to } = rangeOf(period, now);
  const r = await buildReport(t, { from, to: new Date(to.getTime() + 1), tz: t.org.timezone ?? "UTC", now });
  const m = money(t.org);
  const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
  const topWon = Math.max(1, ...r.team.map((p) => p.wonValue));

  return (
    <>
      <PageHeader title="Reports" description="How your quotes turn into work and money" />
      <PageBody>
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Period">
          {(Object.keys(PERIODS) as Period[]).map((k) => (
            <Link key={k} href={`/reports?period=${k}`} aria-current={k === period ? "page" : undefined}
              className={cn("flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm", k === period ? "border-primary bg-primary-soft font-medium text-primary" : "bg-card text-muted-foreground")}>{PERIODS[k]}</Link>
          ))}
        </nav>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            ["Quotes sent", String(r.quotesSent), m(r.sentValue) + " quoted"],
            ["Win rate", pct(r.winRate), `${r.won} won of those decided`],
            ["Won", m(r.wonValue), r.won ? `average ${m(r.averageWon)}` : "no wins yet"],
            ["Collected", m(r.collected), "payments recorded"],
          ].map(([label, value, sub]) => (
            <div key={label} className="rounded-xl border bg-card p-5">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="tabular mt-3 text-2xl font-medium">{value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
            </div>
          ))}
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
          <section className="rounded-xl border bg-card p-5">
            <h2 className="font-medium">Won revenue by month</h2>
            <p className="text-sm text-muted-foreground">Accepted quotes, last 12 months</p>
            <RevenueChart data={r.revenueByMonth} currency={t.org.currency ?? "USD"} locale={t.org.locale ?? "en-US"} />
          </section>

          <div className="flex flex-col gap-4">
            <section className="rounded-xl border bg-card p-5">
              <h2 className="font-medium">Invoices</h2>
              <dl className="tabular mt-3 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted-foreground">Still owed</dt><dd className="font-medium">{m(r.outstanding)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Past due</dt><dd className={cn("font-medium", r.overdue > 0 && "text-destructive")}>{m(r.overdue)}</dd></div>
              </dl>
              <Link href="/invoices?status=sent" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">See unpaid invoices</Link>
            </section>

            <section className="rounded-xl border bg-card">
              <h2 className="border-b px-5 py-3 font-medium">By person</h2>
              {r.team.length === 0 ? <p className="px-5 py-4 text-sm text-muted-foreground">No one yet.</p> : (
                <ol className="divide-y">
                  {r.team.map((p) => (
                    <li key={p.name} className="px-5 py-3 text-sm">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="truncate font-medium">{p.name}</span>
                        <span className="tabular shrink-0">{m(p.wonValue)}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                        <div className="h-full rounded-full bg-primary" style={{ width: `${(p.wonValue / topWon) * 100}%` }} />
                      </div>
                      <p className="tabular mt-1 text-xs text-muted-foreground">{p.sent} sent · {p.won} won · win rate {pct(p.winRate)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      </PageBody>
    </>
  );
}
