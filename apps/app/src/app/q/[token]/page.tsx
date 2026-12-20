import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { Download, Phone, Mail, Globe, CheckCircle2, XCircle, Clock } from "lucide-react";
import { auth } from "@/auth";
import { connectDb } from "@/lib/db";
import { recordView } from "@/server/services/quotes";
import { Organization } from "@/models/Organization";
import { Customer } from "@/models/Customer";
import { Membership } from "@/models/Membership";
import { addressLine } from "@/lib/pdf/build";
import { money } from "@/lib/format";
import { lineTotal } from "@/lib/money/totals";
import { UNIT_LABEL } from "@/components/quote/types";
import { PublicQuoteActions } from "./PublicQuoteActions";
import type { Unit } from "@/lib/constants";

export const metadata: Metadata = { title: "Your quote", robots: { index: false, follow: false } };

export default async function PublicQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await connectDb();
  const h = await headers();
  const session = await auth();
  const peek = await import("@/server/repositories/quotes").then((r) => r.quotesRepo.byToken(token));
  if (!peek || peek.status === "draft") notFound(); // drafts aren't visible until sent
  const isMember = !!(session?.user?.id && (await Membership.exists({ userId: session.user.id, organizationId: peek.organizationId })));
  const q = (await recordView(token, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local", ua: h.get("user-agent")?.slice(0, 300) ?? undefined }, isMember))!;

  const [org, customer] = await Promise.all([Organization.findById(q.organizationId).lean(), q.customerId ? Customer.findOne({ _id: q.customerId, organizationId: q.organizationId }).lean() : null]);
  if (!org) notFound();
  const m = money(org);
  const fmt = (d?: Date | null) => (d ? d.toLocaleDateString(org.locale ?? "en-US", { dateStyle: "long", timeZone: org.timezone ?? undefined }) : undefined);
  const brand = org.brandColor ?? "#2563eb";
  const open = ["sent", "viewed"].includes(q.status) && !(q.validUntil && q.validUntil < new Date());
  // One "variant" per good/better/best option, or just the quote itself. After acceptance only the chosen lines remain.
  const shared = { taxRateBps: q.taxRateBps ?? 0, discount: q.discount?.value ? { type: q.discount.type as "percent" | "fixed", value: q.discount.value } : null, deposit: q.deposit?.value ? { type: q.deposit.type as "percent" | "fixed", value: q.deposit.value } : null };
  const asVariant = (id: string, name: string, sections: typeof q.sections) => ({
    id, name,
    panel: <Sections sections={sections} m={m} />,
    optional: sections.flatMap((s) => s.items.filter((i) => i.optional).map((i) => ({ id: String(i._id), description: i.description, amount: lineTotal(i) }))),
    initialSelected: sections.flatMap((s) => s.items.filter((i) => i.optional && i.selected).map((i) => String(i._id))),
    calc: { ...shared, sections: sections.map((s) => ({ items: s.items.map((i) => ({ id: String(i._id), qty: i.qty, unitPrice: i.unitPrice, unitCost: 0, taxable: i.taxable, optional: i.optional })) })) },
  });
  const variants = q.options?.length && q.status !== "accepted"
    ? q.options.map((o) => asVariant(String(o._id), o.name ?? "Option", o.sections))
    : [asVariant("quote", q.title, q.sections)];
  const initialVariant = Math.max(0, variants.findIndex((v) => v.id === String(q.selectedOptionId)));

  return (
    <main className="min-h-dvh bg-background pb-16">
      {isMember && <p className="bg-warning/15 px-4 py-2 text-center text-sm">You&rsquo;re viewing your customer&rsquo;s page. Your visit isn&rsquo;t counted as a view.</p>}
      <div style={{ backgroundColor: brand }} className="h-1.5" />
      <div className="mx-auto max-w-2xl px-4">
        <header className="flex items-start justify-between gap-4 py-6">
          <div className="min-w-0">
            {org.logoUrl ? <img src={org.logoUrl} alt={org.name} className="mb-3 max-h-12 max-w-48 object-contain" /> : null}
            <p className="text-lg font-semibold">{org.name}</p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {org.phone && <a href={`tel:${org.phone}`} className="flex items-center gap-1"><Phone className="size-3.5" />{org.phone}</a>}
              {org.email && <a href={`mailto:${org.email}`} className="flex items-center gap-1"><Mail className="size-3.5" />{org.email}</a>}
              {org.website && <span className="flex items-center gap-1"><Globe className="size-3.5" />{org.website}</span>}
            </div>
            {org.licenseNumber && <p className="mt-1 text-xs text-muted-foreground">License #{org.licenseNumber}</p>}
          </div>
          <a href={`/q/${token}/pdf`} className="flex h-10 shrink-0 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium"><Download className="size-4" /> PDF</a>
        </header>

        <section className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Quote {q.number}{customer ? ` · for ${customer.name}` : ""}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{q.title}</h1>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span>Issued {fmt(q.sentAt ?? q.createdAt)}</span>
            {q.validUntil && <span>Valid until {fmt(q.validUntil)}</span>}
            {addressLine(q.jobAddress) && <span>Job site: {addressLine(q.jobAddress)}</span>}
          </div>
          {q.intro && <p className="mt-4 whitespace-pre-line">{q.intro}</p>}
        </section>

        {q.status === "accepted" && <Banner icon={<CheckCircle2 className="size-5 text-success" />} title="Quote accepted" body={`Accepted by ${q.signature?.name} on ${fmt(q.acceptedAt)}. ${org.name} will be in touch about next steps.`} />}
        {q.status === "declined" && <Banner icon={<XCircle className="size-5 text-destructive" />} title="Quote declined" body={`Declined on ${fmt(q.declinedAt)}. Contact ${org.name} if you'd like an updated quote.`} />}
        {(q.status === "expired" || (["sent", "viewed"].includes(q.status) && !open)) && <Banner icon={<Clock className="size-5 text-warning" />} title="This quote has expired" body={`Ask ${org.name} for an updated quote.`} />}

        <PublicQuoteActions
          token={token} open={open} status={q.status} brand={brand} variants={variants} initialVariant={initialVariant}
          currency={org.currency ?? "USD"} locale={org.locale ?? "en-US"}
          comments={(q.comments ?? []).map((c) => ({ from: c.from ?? "customer", body: c.body ?? "", at: c.at?.toISOString() ?? "" }))}
        />

        {q.customerNotes && <section className="mt-4 rounded-xl border bg-card p-5"><h2 className="font-medium">Notes</h2><p className="mt-2 whitespace-pre-line text-sm">{q.customerNotes}</p></section>}
        {q.terms && <section className="mt-4 rounded-xl border bg-card p-5"><h2 className="font-medium">Terms & conditions</h2><p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{q.terms}</p></section>}
        {q.exclusions && <section className="mt-4 rounded-xl border bg-card p-5"><h2 className="font-medium">Not included</h2><p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{q.exclusions}</p></section>}
        {q.warranty && <section className="mt-4 rounded-xl border bg-card p-5"><h2 className="font-medium">Warranty</h2><p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{q.warranty}</p></section>}
        <p className="mt-8 text-center text-xs text-muted-foreground">Sent with Quoteasily</p>
      </div>
    </main>
  );
}

function Sections({ sections, m }: { sections: { _id?: unknown; title?: string | null; items: { _id?: unknown; description: string; qty: number; unit?: string | null; unitPrice: number; optional?: boolean | null; notes?: string | null; photoUrls?: string[] | null }[] }[]; m: (n: number) => string }) {
  return (
    <>
      {sections.filter((s) => s.items.some((i) => !i.optional)).map((s) => (
        <section key={String(s._id)} className="mt-4 overflow-hidden rounded-xl border bg-card">
          <h2 className="border-b px-5 py-3 font-medium">{s.title}</h2>
          <ul className="divide-y">
            {s.items.filter((i) => !i.optional).map((i) => (
              <li key={String(i._id)} className="flex justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <p>{i.description}</p>
                  <p className="tabular text-sm text-muted-foreground">{Number(i.qty.toFixed(2))} {UNIT_LABEL[i.unit as Unit]} × {m(i.unitPrice)}</p>
                  {i.notes && <p className="text-sm text-muted-foreground">{i.notes}</p>}
                  {(i.photoUrls?.length ?? 0) > 0 && <div className="mt-2 flex gap-2">{i.photoUrls!.map((u) => <a key={u} href={u} target="_blank"><img src={u} alt="" className="size-16 rounded-lg border object-cover" /></a>)}</div>}
                </div>
                <p className="tabular shrink-0 font-medium">{m(lineTotal(i))}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Banner({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return <div className="mt-4 flex gap-3 rounded-xl border bg-card p-4">{icon}<div><p className="font-medium">{title}</p><p className="text-sm text-muted-foreground">{body}</p></div></div>;
}
