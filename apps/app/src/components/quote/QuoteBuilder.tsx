"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DndContext, PointerSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { ArrowDown, ArrowLeft, ArrowUp, Calculator, ChartColumn, ClipboardList, Copy, Eye, MoreVertical, Plus, Send, Trash2, ExternalLink, CloudOff, Check, Loader2, History, LayoutTemplate } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "./StatusBadge";
import { LineItemRow } from "./LineItemRow";
import { AddItemSheet } from "./AddItemSheet";
import { CustomerPicker } from "./CustomerPicker";
import { HelpButton } from "@/components/layout/HelpButton";
import { TotalsBar } from "./TotalsBar";
import { OptionTabs, MAX_OPTIONS } from "./OptionTabs";
import { SendSheet } from "./SendSheet";
import { TakeoffSheet } from "@/components/electrical/TakeoffSheet";
import { BidSummarySheet } from "@/components/electrical/BidSummarySheet";
import { adjustSellPrices, type BidSettings, type PriceAdjustment } from "@/lib/electrical/bid";
import type { TakeoffCatalogItem } from "@/lib/electrical/catalog";
import type { TakeoffQuoteSection } from "@/lib/electrical/toQuote";
import { currencySymbol } from "@/components/MoneyInput";
import { computeTotals, lineTotal } from "@/lib/money/totals";
import { formatMoney } from "@/lib/money";
import { saveQuoteAction, duplicateQuoteAction, deleteQuoteAction, saveQuoteAsTemplateAction } from "@/app/(app)/quotes/actions";
import { createInvoiceAction } from "@/app/(app)/invoices/actions";
import type { QuoteStatus } from "@/lib/constants";
import { cloneSections, newId, type BCustomer, type BLine, type BOrg, type BQuote } from "./types";

type SaveState = "saved" | "saving" | "dirty" | "error" | "invalid" | "conflict";

// With options, q.sections is the active option's working copy; write it back into that option before saving.
const withActive = (q: BQuote, active: number) => q.options.map((o, i) => (i === active ? { ...o, sections: q.sections } : o));
const NAMES = ["Good", "Better", "Best", "Premium"];

const payload = (q: BQuote, active: number) => ({
  title: q.title, customerId: q.customerId, jobAddress: q.jobAddress, sections: q.sections, options: withActive(q, active), discount: q.discount, deposit: q.deposit, taxRateBps: q.taxRateBps,
  validUntil: q.validUntil, intro: q.intro, terms: q.terms, exclusions: q.exclusions, warranty: q.warranty, customerNotes: q.customerNotes, internalNotes: q.internalNotes, layout: q.layout,
  bidSettings: q.bidSettings,
});

export function QuoteBuilder({ initial, org, initialCustomer, publicUrl, invoiceId, takeoffCatalog, readOnly = false }: { initial: BQuote; org: BOrg; initialCustomer: BCustomer; publicUrl: string; invoiceId: string | null; takeoffCatalog: TakeoffCatalogItem[]; readOnly?: boolean }) {
  const router = useRouter();
  // Start on the accepted option if there is one; the loader already put its lines in sections.
  const startOpt = Math.max(0, initial.options.findIndex((o) => o._id === initial.selectedOptionId));
  const [q, setQ] = useState(() => (initial.options.length ? { ...initial, sections: initial.options[startOpt].sections } : initial));
  const [opt, setOpt] = useState(startOpt);
  const optRef = useRef(startOpt);
  optRef.current = opt;
  const [customer, setCustomer] = useState(initialCustomer);
  const [status, setStatus] = useState(initial.status); // kept apart from q so status changes never trigger autosave
  const [save, setSave] = useState<SaveState>("saved");
  const [adding, setAdding] = useState<number | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [takeoffOpen, setTakeoffOpen] = useState(false);
  const [bidOpen, setBidOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [, startNav] = useTransition();

  const m = useCallback((n: number) => formatMoney(n, org.currency, org.locale), [org.currency, org.locale]);
  const sym = currencySymbol(org.currency, org.locale);
  const totals = useMemo(() => computeTotals(q), [q]);

  // ---------- autosave ----------
  const rev = useRef(initial.editRev), blocked = useRef(false), latest = useRef(q), timer = useRef<ReturnType<typeof setTimeout>>(undefined), inflight = useRef<Promise<boolean> | null>(null), dirty = useRef(false), first = useRef(true);
  latest.current = q;

  const doSave = useCallback(async (): Promise<boolean> => {
    if (inflight.current) await inflight.current;
    if (blocked.current) return false;
    if (!dirty.current) return true;
    dirty.current = false;
    setSave("saving");
    inflight.current = saveQuoteAction(initial._id, payload(latest.current, optRef.current), rev.current).then((res) => {
      inflight.current = null;
      if (!res.ok) {
        dirty.current = true;
        if (res.code === "ConflictError") {
          // Someone saved a newer version elsewhere: stop autosaving rather than overwrite it.
          blocked.current = true;
          setSave("conflict");
          toast.error(res.error, { id: "save-conflict", duration: Infinity, action: { label: "Reload", onClick: () => window.location.reload() } });
          return false;
        }
        // Validation errors are deterministic: show once, wait for the next edit instead of retrying.
        setSave("invalid");
        toast.error(res.error, { id: "save-error" });
        return false;
      }
      rev.current = res.data.editRev;
      toast.dismiss("save-error");
      if (res.data.status) setStatus(res.data.status);
      setSave(dirty.current ? "dirty" : "saved");
      return true;
    }, () => { inflight.current = null; dirty.current = true; setSave("error"); timer.current = setTimeout(doSave, 5000); return false; });
    return inflight.current;
  }, [initial._id]);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (readOnly) return; // viewers can switch option tabs but never save
    dirty.current = true;
    setSave("dirty");
    clearTimeout(timer.current);
    timer.current = setTimeout(doSave, 700);
  }, [q, doSave, readOnly]);

  const flush = useCallback(async () => { clearTimeout(timer.current); return doSave(); }, [doSave]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // ---------- edits ----------
  const patch = (p: Partial<BQuote>) => setQ((cur) => ({ ...cur, ...p }));
  const editSection = (si: number, fn: (items: BLine[]) => BLine[]) => setQ((cur) => ({ ...cur, sections: cur.sections.map((s, i) => (i === si ? { ...s, items: fn(s.items) } : s)) }));
  // A takeoff arrives as job phases. Drop the empty starter section, keep everything already priced.
  const applyTakeoff = (sections: TakeoffQuoteSection[]) => {
    setQ((cur) => ({ ...cur, sections: [...cur.sections.filter((s) => s.items.length > 0), ...(sections as unknown as BQuote["sections"])] }));
    toast.success("Takeoff added in phases");
  };
  const locked = ["invoiced", "paid"].includes(status);
  const changeBidSettings = (bidSettings: BidSettings) => patch({ bidSettings });
  const adjustBidPrices = (a: PriceAdjustment) => {
    if (["accepted"].includes(status) && !confirm("Changing customer prices clears their acceptance and moves the quote back to Sent. Continue?")) return;
    setQ((cur) => adjustSellPrices(cur, a));
    toast.success("Sell prices adjusted");
  };
  const moveSection = (si: number, d: -1 | 1) => setQ((cur) => ({ ...cur, sections: arrayMove(cur.sections, si, si + d) }));

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onDragEnd = (si: number) => (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    editSection(si, (items) => arrayMove(items, items.findIndex((i) => i._id === e.active.id), items.findIndex((i) => i._id === e.over!.id)));
  };

  const nav = (fn: () => Promise<unknown>) => startNav(async () => { if (!(await flush()) && !confirm("Your latest changes couldn't be saved. Leave anyway?")) return; const r = (await fn()) as { ok: boolean; error?: string } | undefined; if (r && !r.ok) toast.error(r.error); });
  const lineCount = q.sections.reduce((a, s) => a + s.items.length, 0);

  // ---------- options ----------
  const switchOpt = (n: number) => { if (n === opt) return; setQ((cur) => { const o = withActive(cur, opt); return { ...cur, options: o, sections: o[n].sections }; }); setOpt(n); };
  const addOpt = () => {
    if (!org.canOptions && !q.options.length) return void toast.error("Good / better / best options come with Pro.", { action: { label: "See plans", onClick: () => window.location.assign("/settings/billing") } });
    addOptState();
  };
  const addOptState = () => setQ((cur) => {
    if (cur.options.length >= MAX_OPTIONS) return cur;
    const base = cur.options.length ? withActive(cur, opt) : [{ _id: newId(), name: NAMES[0], sections: cur.sections }];
    const copy = { _id: newId(), name: NAMES[base.length] ?? `Option ${base.length + 1}`, sections: cloneSections(cur.sections) };
    setOpt(base.length);
    return { ...cur, options: [...base, copy], sections: copy.sections };
  });
  const removeOpt = (n: number) => {
    const o = q.options[n];
    if (!confirm(`Remove the "${o.name || "untitled"}" option and its lines?`)) return;
    setQ((cur) => {
      const rest = withActive(cur, opt).filter((_, i) => i !== n);
      if (rest.length === 1) { setOpt(0); return { ...cur, options: [], sections: rest[0].sections }; } // one option left is just the quote
      const next = Math.min(n, rest.length - 1);
      setOpt(next);
      return { ...cur, options: rest, sections: rest[next].sections };
    });
  };
  const optionTabs = q.options.map((o, i) => ({ _id: o._id, name: o.name, total: computeTotals({ ...q, sections: i === opt ? q.sections : o.sections }).total }));

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-card px-2 md:px-4">
        <Button variant="ghost" size="icon" aria-label="Back to quotes" onClick={() => nav(async () => router.push("/quotes"))}><ArrowLeft /></Button>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-medium"><span className="truncate">{q.number}</span> <StatusBadge status={status as QuoteStatus} /></p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground" role="status" aria-live="polite">
            {save === "saving" ? <><Loader2 className="size-3 animate-spin" /> Saving…</> : save === "error" ? <><CloudOff className="size-3 text-warning" /> Not saved, retrying</> : save === "invalid" ? <><CloudOff className="size-3 text-warning" /> Not saved: check your last change</> : save === "conflict" ? <><CloudOff className="size-3 text-destructive" /> Changed elsewhere, reload</> : save === "dirty" ? "Editing…" : <><Check className="size-3 text-success" /> Saved</>}
          </p>
        </div>
        <div className="hidden gap-2 md:flex">
          <Button variant="outline" onClick={() => setBidOpen(true)}><ChartColumn /> Bid summary</Button>
          <Button variant="outline" onClick={() => nav(async () => router.push(`/quotes/${q._id}/preview`))}><Eye /> Preview</Button>
          {!readOnly && <Button variant="accent" onClick={() => setSending(true)}><Send /> Send</Button>}
        </div>
        <HelpButton />
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="More actions" />}><MoreVertical /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={() => nav(async () => router.push(`/quotes/${q._id}/preview`))}><Eye /> Preview PDF</DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.open(publicUrl, "_blank", "noopener")}><ExternalLink /> Open customer page</DropdownMenuItem>
            <DropdownMenuItem onClick={() => nav(() => duplicateQuoteAction(q._id))}><Copy /> Duplicate</DropdownMenuItem>
            <DropdownMenuItem onClick={() => nav(async () => router.push(`/quotes/${q._id}/activity`))}>Activity</DropdownMenuItem>
            <DropdownMenuItem onClick={() => nav(async () => router.push(`/quotes/${q._id}/versions`))}><History /> Version history</DropdownMenuItem>
            <DropdownMenuItem onClick={() => nav(async () => router.push(`/quotes/${q._id}/documents`))}><ClipboardList /> Estimate documents</DropdownMenuItem>
            {!readOnly && <DropdownMenuItem onClick={() => setTakeoffOpen(true)}><Calculator /> Electrical takeoff</DropdownMenuItem>}
            <DropdownMenuItem onClick={() => setBidOpen(true)}><ChartColumn /> Bid summary</DropdownMenuItem>
            {!readOnly && <DropdownMenuItem onClick={() => nav(async () => {
              const r = await saveQuoteAsTemplateAction(q._id, q.title);
              if (r.ok) toast.success("Saved to Templates", { action: { label: "View", onClick: () => router.push("/templates") } });
              return r;
            })}><LayoutTemplate /> Save as template</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => confirm("Delete this quote? This can't be undone.") && nav(() => deleteQuoteAction(q._id))}><Trash2 /> Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* flex gap, not space-y: the cards sit inside a display:contents fieldset, which space-y can't reach */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-3 py-4 pb-40 md:px-6">
        {readOnly && <p className="rounded-xl border bg-muted px-3 py-2 text-sm">You have view-only access. Ask an owner or admin to change your role to edit quotes.</p>}
        <fieldset disabled={readOnly} className="contents">
        {["accepted", "invoiced", "paid"].includes(status) && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-success/30 bg-success/5 p-3 text-sm">
            <p className="min-w-0 flex-1">{invoiceId
              ? <>Invoiced. <span className="text-muted-foreground">Items and prices are locked; void the invoice to change them.</span></>
              : <>Accepted by your customer. <span className="text-muted-foreground">Changing items or prices clears their approval.</span></>}</p>
            {invoiceId
              ? <Button variant="outline" onClick={() => nav(async () => router.push(`/invoices/${invoiceId}`))}>View invoice</Button>
              : <Button onClick={() => nav(() => createInvoiceAction(q._id))}>Create invoice</Button>}
          </div>
        )}
        <CustomerPicker customer={customer} onPick={(c) => { setCustomer(c); patch({ customerId: c.id }); }} />
        <div className="space-y-1.5">
          <Label htmlFor="title" className="sr-only">Quote title</Label>
          <Input id="title" value={q.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Job title, e.g. 200A service upgrade" className="h-12 text-lg font-medium" />
        </div>

        <OptionTabs options={optionTabs} active={opt} acceptedId={status === "accepted" ? q.selectedOptionId : null} m={m}
          onSelect={switchOpt} onAdd={addOpt} onRemove={removeOpt}
          onRename={(name) => setQ((cur) => ({ ...cur, options: cur.options.map((o, i) => (i === opt ? { ...o, name } : o)) }))} />

        {q.sections.map((s, si) => (
          <section key={s._id} className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center border-b py-1.5 pl-6">
              <Input value={s.title} aria-label="Section title" onChange={(e) => setQ((cur) => ({ ...cur, sections: cur.sections.map((x, i) => (i === si ? { ...x, title: e.target.value } : x)) }))} className="h-10 flex-1 border-transparent bg-transparent font-medium shadow-none focus-visible:border-ring" />
              <span className="tabular -mr-1 text-sm text-muted-foreground">{m(s.items.reduce((a, i) => a + (i.optional && !i.selected ? 0 : lineTotal(i)), 0))}</span>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Section actions" />}><MoreVertical /></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem disabled={si === 0} onClick={() => moveSection(si, -1)}><ArrowUp /> Move up</DropdownMenuItem>
                  <DropdownMenuItem disabled={si === q.sections.length - 1} onClick={() => moveSection(si, 1)}><ArrowDown /> Move down</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" disabled={q.sections.length === 1} onClick={() => (s.items.length === 0 || confirm(`Delete "${s.title}" and its ${s.items.length} lines?`)) && setQ((cur) => ({ ...cur, sections: cur.sections.filter((_, i) => i !== si) }))}><Trash2 /> Delete section</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {/* stable id: dnd-kit otherwise numbers its a11y ids per render, which breaks hydration */}
            <DndContext id={`dnd-${s._id}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd(si)}>
              <SortableContext items={s.items.map((i) => i._id)} strategy={verticalListSortingStrategy}>
                <ul className="divide-y">
                  {s.items.map((line, ii) => (
                    <LineItemRow key={line._id} line={line} sym={sym} m={m} autoOpen={focusId === line._id}
                      onChange={(p) => editSection(si, (items) => items.map((x) => (x._id === line._id ? { ...x, ...p } : x)))}
                      onDuplicate={() => editSection(si, (items) => [...items.slice(0, ii + 1), { ...line, _id: newId(), photoUrls: [...line.photoUrls] }, ...items.slice(ii + 1)])}
                      onRemove={() => { editSection(si, (items) => items.filter((x) => x._id !== line._id)); toast("Line removed", { action: { label: "Undo", onClick: () => editSection(si, (items) => [...items.slice(0, ii), line, ...items.slice(ii)]) } }); }} />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
            <button onClick={() => setAdding(si)} className="flex h-12 w-full items-center justify-center gap-2 border-t text-sm font-medium text-primary hover:bg-primary-soft"><Plus className="size-4" /> Add item</button>
          </section>
        ))}
        <Button variant="outline" className="w-full" onClick={() => patch({ sections: [...q.sections, { _id: newId(), title: "New section", items: [] }] })}><Plus /> Add section</Button>

        <details className="group rounded-xl border bg-card">
          <summary className="flex h-12 cursor-pointer list-none items-center px-4 font-medium">Details, notes & terms</summary>
          <div className="space-y-4 border-t p-4">
            <div className="space-y-1.5"><Label htmlFor="job-line1">Job site address</Label><Input id="job-line1" value={q.jobAddress?.line1 ?? ""} onChange={(e) => patch({ jobAddress: { ...q.jobAddress, line1: e.target.value } })} placeholder="Street" /></div>
            <div className="grid grid-cols-3 gap-2">
              <Input aria-label="City" placeholder="City" value={q.jobAddress?.city ?? ""} onChange={(e) => patch({ jobAddress: { ...q.jobAddress, city: e.target.value } })} />
              <Input aria-label="State" placeholder="State" value={q.jobAddress?.region ?? ""} onChange={(e) => patch({ jobAddress: { ...q.jobAddress, region: e.target.value } })} />
              <Input aria-label="ZIP" placeholder="ZIP" value={q.jobAddress?.postalCode ?? ""} onChange={(e) => patch({ jobAddress: { ...q.jobAddress, postalCode: e.target.value } })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label htmlFor="valid">Valid until</Label><Input id="valid" type="date" value={q.validUntil?.slice(0, 10) ?? ""} onChange={(e) => patch({ validUntil: e.target.value ? new Date(`${e.target.value}T23:59:59`).toISOString() : null })} /></div>
              <div className="space-y-1.5"><Label htmlFor="layout">PDF layout</Label>
                <select id="layout" value={q.layout} onChange={(e) => patch({ layout: e.target.value as BQuote["layout"] })} className="h-11 w-full rounded-lg border bg-card px-3"><option value="classic">Classic</option><option value="modern">Modern</option><option value="compact">Compact</option></select>
              </div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="intro">Intro / scope summary</Label><Textarea id="intro" rows={3} value={q.intro ?? ""} onChange={(e) => patch({ intro: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="cnotes">Notes for customer</Label><Textarea id="cnotes" rows={3} value={q.customerNotes ?? ""} onChange={(e) => patch({ customerNotes: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="inotes">Internal notes <span className="font-normal text-muted-foreground">(never shown to the customer)</span></Label><Textarea id="inotes" rows={3} value={q.internalNotes ?? ""} onChange={(e) => patch({ internalNotes: e.target.value })} className="bg-warning/5" /></div>
            <div className="space-y-1.5"><Label htmlFor="terms">Terms & conditions</Label><Textarea id="terms" rows={5} value={q.terms ?? ""} onChange={(e) => patch({ terms: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="exclusions">Not included <span className="font-normal text-muted-foreground">(exclusions)</span></Label><Textarea id="exclusions" rows={3} value={q.exclusions ?? ""} onChange={(e) => patch({ exclusions: e.target.value })} placeholder="Permits, drywall repair, painting, repairs found after opening the wall…" /></div>
            <div className="space-y-1.5"><Label htmlFor="warranty">Warranty</Label><Textarea id="warranty" rows={3} value={q.warranty ?? ""} onChange={(e) => patch({ warranty: e.target.value })} placeholder="Workmanship warranty, manufacturer warranty, what is covered…" /></div>
          </div>
        </details>
        {lineCount === 0 && <p className="text-center text-sm text-muted-foreground">Tap &ldquo;Add item&rdquo; to search your price book, insert an assembly or type a custom line.</p>}
        </fieldset>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 pb-[env(safe-area-inset-bottom)] md:left-[240px]">
        <fieldset disabled={readOnly} className="contents">
        <TotalsBar totals={totals} m={m} sym={sym} taxRateBps={q.taxRateBps} discount={q.discount} deposit={q.deposit} onChange={(p) => patch(p)} />
        <div className="grid grid-cols-2 gap-2 border-t bg-card p-2 md:hidden">
          <Button variant="outline" onClick={() => nav(async () => router.push(`/quotes/${q._id}/preview`))}><Eye /> Preview</Button>
          <Button variant="accent" disabled={readOnly} onClick={() => setSending(true)}><Send /> Send</Button>
        </div>
        </fieldset>
      </div>

      <AddItemSheet open={adding !== null} onOpenChange={(o) => !o && setAdding(null)} m={m} defaultMarkupBps={org.defaultMarkupBps}
        onTakeoff={() => { setAdding(null); setTakeoffOpen(true); }}
        onAdd={(lines, focus) => { if (adding === null) return; editSection(adding, (items) => [...items, ...lines]); if (focus) setFocusId(lines[0]._id); setAdding(null); }} />
      <TakeoffSheet open={takeoffOpen} onOpenChange={setTakeoffOpen} catalog={takeoffCatalog} currency={org.currency} locale={org.locale} onApply={applyTakeoff} />
      <BidSummarySheet open={bidOpen} onOpenChange={setBidOpen} quote={q} currency={org.currency} locale={org.locale}
        canAdjust={!readOnly && !locked} onSettingsChange={changeBidSettings} onAdjust={adjustBidPrices} />
      <SendSheet open={sending} onOpenChange={setSending} quoteId={q._id} publicUrl={publicUrl} email={customer?.email} phone={customer?.phone} orgName={org.name} title={q.title} expired={!!q.validUntil && new Date(q.validUntil) < new Date()} flush={flush} onSent={() => setStatus((s) => (["draft", "expired", "declined"].includes(s) ? "sent" : s))} />
      <Link href="/quotes" className="sr-only">All quotes</Link>
    </div>
  );
}
