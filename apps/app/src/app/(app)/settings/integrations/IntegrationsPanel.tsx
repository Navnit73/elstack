"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarDays, Copy, Download, Eye, EyeOff, RefreshCw, Send, Trash2, Webhook } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { addWebhookAction, removeWebhookAction, resetCalendarAction, testWebhookAction } from "./actions";

type Hook = { id: string; url: string; secret: string; events: string[]; lastStatus: number | null; lastError: string | null; lastAt: string | null };

// Copy runs synchronously inside the tap (iOS blocks clipboard writes after an await).
const copy = (text: string, what: string) => navigator.clipboard.writeText(text).then(() => toast.success(`${what} copied`), () => toast.error("Couldn't copy. Select the text instead."));

export function IntegrationsPanel({ calendarUrl, events, hooks }: { calendarUrl: string | null; events: Record<string, string>; hooks: Hook[] }) {
  const [busy, start] = useTransition();
  const [act, setAct] = useState("");
  const [url, setUrl] = useState("");
  const [picked, setPicked] = useState<string[]>(Object.keys(events));
  const [shown, setShown] = useState<string | null>(null);

  const go = (key: string, fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) => {
    setAct(key);
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error);
      toast.success(ok);
      after?.();
    });
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="rounded-xl border bg-card p-5">
        <h2 className="flex items-center gap-2 font-medium"><Download className="size-4 text-muted-foreground" /> QuickBooks Online</h2>
        <p className="mt-1 text-sm text-muted-foreground">Download your invoices and customers as CSV files, then import them in QuickBooks Online under Settings, Import data. Void invoices are left out.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="/api/export/quickbooks" className="inline-flex h-11 items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted"><Download className="size-4" /> Invoices CSV</a>
          <a href="/api/export/customers" className="inline-flex h-11 items-center gap-2 rounded-lg border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted"><Download className="size-4" /> Customers CSV</a>
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="flex items-center gap-2 font-medium"><CalendarDays className="size-4 text-muted-foreground" /> Calendar</h2>
        <p className="mt-1 text-sm text-muted-foreground">See when quotes expire and invoices are due in Google, Apple or Outlook calendar. In Google Calendar: Other calendars, +, From URL, then paste the link.</p>
        {calendarUrl ? (
          <div className="mt-4 space-y-2">
            <div className="flex gap-2">
              <Input readOnly value={calendarUrl} aria-label="Calendar link" className="flex-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
              <Button variant="outline" size="icon" aria-label="Copy calendar link" onClick={() => copy(calendarUrl, "Calendar link")}><Copy /></Button>
            </div>
            <p className="text-xs text-muted-foreground">Anyone with this link can see these dates. Reset it if it gets shared by mistake.</p>
            <Button variant="ghost" pending={busy && act === "cal"} disabled={busy}
              onClick={() => confirm("Reset the calendar link? Calendars using the old link stop updating.") && go("cal", resetCalendarAction, "New calendar link created")}><RefreshCw /> Reset link</Button>
          </div>
        ) : (
          <Button className="mt-4" pending={busy && act === "cal"} disabled={busy} onClick={() => go("cal", resetCalendarAction, "Calendar link created")}><CalendarDays /> Create calendar link</Button>
        )}
      </section>

      <section className="rounded-xl border bg-card p-5 lg:col-span-2">
        <h2 className="flex items-center gap-2 font-medium"><Webhook className="size-4 text-muted-foreground" /> Webhooks and Zapier</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Send events to another app as they happen. In Zapier, start a Zap with &ldquo;Webhooks by Zapier&rdquo;, choose Catch Hook and paste its URL here.
          Each request carries an <code className="rounded bg-muted px-1">X-QuoteEasily-Signature</code> header signed with the hook&rsquo;s secret.
        </p>

        {hooks.length > 0 && (
          <ul className="mt-4 divide-y rounded-lg border">
            {hooks.map((h) => (
              <li key={h.id} className="flex flex-wrap items-start gap-3 p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-xs">{h.url}</p>
                  <p className="mt-1 text-muted-foreground">{h.events.map((e) => events[e] ?? e).join(", ")}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs">
                    <span aria-hidden className={cn("size-2 rounded-full", h.lastAt === null ? "bg-muted-foreground/40" : h.lastError ? "bg-destructive" : "bg-success")} />
                    {h.lastAt === null ? <span className="text-muted-foreground">Nothing sent yet</span>
                      : h.lastError ? <span className="text-destructive">Last delivery failed ({h.lastError}) · {h.lastAt}</span>
                      : <span className="text-muted-foreground">Last delivery OK ({h.lastStatus}) · {h.lastAt}</span>}
                  </p>
                  {shown === h.id && <p className="mt-2 flex items-center gap-2"><code className="truncate rounded bg-muted px-2 py-1 text-xs">{h.secret}</code><Button variant="ghost" size="icon-sm" aria-label="Copy secret" onClick={() => copy(h.secret, "Secret")}><Copy /></Button></p>}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" aria-label={shown === h.id ? "Hide secret" : "Show secret"} onClick={() => setShown(shown === h.id ? null : h.id)}>{shown === h.id ? <EyeOff /> : <Eye />}</Button>
                  <Button variant="ghost" size="icon" aria-label="Send a test event" pending={busy && act === `t-${h.id}`} disabled={busy}
                    onClick={() => { setAct(`t-${h.id}`); start(async () => {
                      const r = await testWebhookAction(h.id);
                      if (!r.ok) return void toast.error(r.error);
                      if (r.data.error) toast.error(`Test sent, but the other app answered: ${r.data.error}`);
                      else toast.success(`Test delivered (HTTP ${r.data.status})`);
                    }); }}><Send /></Button>
                  <Button variant="ghost" size="icon" aria-label="Delete webhook" pending={busy && act === `d-${h.id}`} disabled={busy}
                    onClick={() => confirm("Delete this webhook?") && go(`d-${h.id}`, () => removeWebhookAction(h.id), "Webhook deleted")}><Trash2 /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {hooks.length < 5 && (
          <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); go("add", () => addWebhookAction({ url, events: picked }), "Webhook added", () => setUrl("")); }}>
            <div className="space-y-1.5"><Label htmlFor="hook-url">Webhook URL</Label><Input id="hook-url" type="url" inputMode="url" placeholder="https://hooks.zapier.com/hooks/catch/…" value={url} onChange={(e) => setUrl(e.target.value)} required /></div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Send these events</legend>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(events).map(([k, label]) => (
                  <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm">
                    <Checkbox checked={picked.includes(k)} onCheckedChange={(v) => setPicked(v ? [...picked, k] : picked.filter((x) => x !== k))} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="submit" pending={busy && act === "add"} disabled={busy || !url || !picked.length}><Webhook /> Add webhook</Button>
          </form>
        )}
      </section>
    </div>
  );
}
