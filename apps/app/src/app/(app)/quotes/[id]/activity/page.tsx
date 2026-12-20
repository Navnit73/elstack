import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTenant } from "@/server/tenant";
import { quotesRepo } from "@/server/repositories/quotes";
import { activityRepo } from "@/server/repositories/activity";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { LinkButton } from "@/components/ui/link-button";
import { ACTIVITY_LABEL } from "@/lib/format";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTenant();
  const q = await quotesRepo.get(t, id);
  if (!q) notFound();
  const log = await activityRepo.forEntity(t, id);
  const fmt = (d: Date) => d.toLocaleString(t.org.locale ?? "en-US", { dateStyle: "medium", timeStyle: "short", timeZone: t.org.timezone ?? undefined });
  return (
    <>
      <PageHeader title={`${q.number} activity`} description={q.title} actions={<LinkButton variant="outline" href={`/quotes/${id}`}>Back to quote</LinkButton>} />
      <PageBody>
        {q.signature?.at && (
          <section className="rounded-xl border bg-card p-4 text-sm">
            <h2 className="font-medium">Acceptance record</h2>
            <dl className="mt-2 grid grid-cols-[120px_1fr] gap-y-1">
              <dt className="text-muted-foreground">Signed by</dt><dd>{q.signature.name}</dd>
              {q.signature.imageUrl?.startsWith("data:image/png;base64,") && (
                <><dt className="text-muted-foreground">Signature</dt><dd><img src={q.signature.imageUrl} alt={`Signature of ${q.signature.name}`} className="h-16 rounded-md border bg-white" /></dd></>
              )}
              <dt className="text-muted-foreground">When</dt><dd>{fmt(q.signature.at)}</dd>
              <dt className="text-muted-foreground">IP address</dt><dd>{q.signature.ip ?? "—"}</dd>
              <dt className="text-muted-foreground">Device</dt><dd className="break-all">{q.signature.ua ?? "—"}</dd>
            </dl>
          </section>
        )}
        {!!q.comments?.length && (
          <section className="rounded-xl border bg-card p-4 text-sm">
            <h2 className="font-medium">Customer comments</h2>
            <ul className="mt-2 space-y-2">{q.comments.map((c, i) => <li key={i} className="rounded-lg bg-muted p-3">{c.body}<span className="mt-1 block text-xs text-muted-foreground">{c.at && fmt(c.at)}</span></li>)}</ul>
          </section>
        )}
        <ol className="divide-y rounded-xl border bg-card">
          {log.map((a) => (
            <li key={String(a._id)} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span><span className="font-medium capitalize">{ACTIVITY_LABEL[a.action] ?? a.action}</span>{a.actor === "customer" && <span className="text-muted-foreground"> · by customer{a.ip ? ` from ${a.ip}` : ""}</span>}{(a.meta as { to?: string; channel?: string })?.to && <span className="text-muted-foreground"> · to {(a.meta as { to: string }).to}</span>}</span>
              <span className="text-xs text-muted-foreground">{fmt(a.createdAt)}</span>
            </li>
          ))}
        </ol>
      </PageBody>
    </>
  );
}
