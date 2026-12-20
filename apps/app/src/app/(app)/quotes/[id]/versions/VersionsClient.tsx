"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { History, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { restoreVersionAction } from "@/app/(app)/quotes/actions";

type VLine = { description: string; qty: number; unit?: string | null; unitPrice: number };
type VSection = { title: string; items: VLine[] };
type VOption = { name?: string | null; sections: VSection[]; totals?: { total?: number } | null };
export type VersionView = {
  version: number; at?: string; sections: VSection[]; totals?: { subtotal?: number; discount?: number; tax?: number; total?: number } | null;
  options?: VOption[]; intro?: string | null; terms?: string | null; exclusions?: string | null; warranty?: string | null;
};

const fmtQty = (n: number) => Number(n.toFixed(2));

export function VersionsClient({ quoteId, versions, currentVersion, status, currency, locale, timeZone, canEdit }: {
  quoteId: string; versions: VersionView[]; currentVersion: number; status: string; currency: string; locale: string; timeZone?: string; canEdit: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(versions[0]?.version ?? null);
  const [restoring, setRestoring] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const m = (n: number) => formatMoney(n, currency, locale);
  const locked = status === "invoiced" || status === "paid";
  const declined = status === "declined";
  const date = (d?: string) => d ? new Date(d).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short", timeZone }) : "—";

  const restore = (v: number) => start(async () => {
    setRestoring(v);
    const res = await restoreVersionAction(quoteId, v);
    if (!res.ok) { setRestoring(null); return void toast.error(res.error); }
    toast.success(`Version ${v} restored`);
    router.push(`/quotes/${quoteId}`);
    router.refresh();
  });

  if (!versions.length) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
        <History className="mb-3 size-8 text-muted-foreground" />
        <h2 className="font-medium">No sent versions yet</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">Each time you send the quote, a snapshot of exactly what the customer saw is saved here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {locked && <p className="rounded-xl border bg-muted px-3 py-2 text-sm">This quote has an invoice, so its items and prices are locked. Void the invoice before restoring an earlier version.</p>}
      {declined && <p className="rounded-xl border bg-muted px-3 py-2 text-sm">This quote was declined. Restoring replaces its scope; send it again to reopen it for the customer.</p>}
      {status === "accepted" && <p className="rounded-xl border border-warning/40 bg-warning/5 px-3 py-2 text-sm">Restoring an earlier version changes the agreed scope, so the customer&apos;s signature is cleared and the quote returns to Sent.</p>}
      {status === "expired" && <p className="rounded-xl border bg-muted px-3 py-2 text-sm">This quote has expired. Restoring an earlier version keeps it expired; set a new valid-until date and send it again.</p>}

      <ol className="space-y-3">
        {versions.map((v) => {
          const expanded = open === v.version;
          const isCurrent = v.version === currentVersion;
          return (
            <li key={v.version} className="overflow-hidden rounded-xl border bg-card">
              <div className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <button onClick={() => setOpen(expanded ? null : v.version)} aria-expanded={expanded} className="min-w-0 flex-1 text-left">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      Version {v.version}
                      {isCurrent && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">Latest sent</span>}
                    </p>
                    <p className="text-sm text-muted-foreground">Sent {date(v.at)} · {v.sections.reduce((n, s) => n + s.items.length, 0)} line{v.sections.reduce((n, s) => n + s.items.length, 0) === 1 ? "" : "s"}</p>
                  </button>
                  <span className="tabular shrink-0 font-medium">{m(v.totals?.total ?? 0)}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={() => setOpen(expanded ? null : v.version)}>{expanded ? "Hide" : "View"}</Button>
                  {canEdit && (
                    <Button variant="outline" size="sm" className="flex-1 sm:flex-none" disabled={pending || locked} pending={pending && restoring === v.version}
                      onClick={() => confirm(`Restore version ${v.version}? The current scope will be replaced.${status === "accepted" ? " The customer's signature will be cleared." : ""}`) && restore(v.version)}>
                      <RotateCcw /> Restore
                    </Button>
                  )}
                </div>
              </div>

              {expanded && (
                <div className="space-y-4 border-t bg-muted/20 px-4 py-4">
                  {v.intro && <p className="whitespace-pre-line text-sm">{v.intro}</p>}
                  {v.options?.length ? (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">Options on this version</p>
                      {v.options.map((o, oi) => (
                        <div key={oi} className="rounded-lg border bg-card p-3 text-sm">
                          <p className="flex justify-between gap-3"><span className="font-medium">{o.name || `Option ${oi + 1}`}</span><span className="tabular">{m(o.totals?.total ?? 0)}</span></p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="space-y-3">
                    {v.sections.map((s, si) => (
                      <section key={si}>
                        <h3 className="text-sm font-medium">{s.title}</h3>
                        <ul className="mt-1 divide-y rounded-lg border bg-card text-sm">
                          {s.items.map((i, ii) => (
                            <li key={ii} className="flex items-start justify-between gap-3 px-3 py-2">
                              <div className="min-w-0">
                                <p>{i.description}</p>
                                <p className="tabular text-xs text-muted-foreground">{fmtQty(i.qty)} {i.unit ?? "ea"} × {m(i.unitPrice)}</p>
                              </div>
                              <span className="tabular shrink-0">{m(Math.round(i.qty * i.unitPrice))}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                  <dl className="tabular ml-auto max-w-xs space-y-1 text-sm">
                    <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{m(v.totals?.subtotal ?? 0)}</dd></div>
                    {(v.totals?.discount ?? 0) > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Discount</dt><dd>-{m(v.totals?.discount ?? 0)}</dd></div>}
                    {(v.totals?.tax ?? 0) > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Tax</dt><dd>{m(v.totals?.tax ?? 0)}</dd></div>}
                    <div className="flex justify-between border-t pt-1 font-medium"><dt>Total</dt><dd>{m(v.totals?.total ?? 0)}</dd></div>
                  </dl>
                  {(v.terms || v.exclusions || v.warranty) && (
                    <div className="grid gap-3 text-sm sm:grid-cols-3">
                      {v.terms && <div><p className="font-medium">Terms</p><p className="mt-1 whitespace-pre-line text-muted-foreground">{v.terms}</p></div>}
                      {v.exclusions && <div><p className="font-medium">Not included</p><p className="mt-1 whitespace-pre-line text-muted-foreground">{v.exclusions}</p></div>}
                      {v.warranty && <div><p className="font-medium">Warranty</p><p className="mt-1 whitespace-pre-line text-muted-foreground">{v.warranty}</p></div>}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
