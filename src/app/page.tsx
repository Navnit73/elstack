import type { Metadata } from "next";
import Link from "next/link";
import { GROUPS, PAGES } from "@/lib/pages";
import { SITE } from "@/lib/site";
import { Hero, Pains, Features, Steps, Faqs, CtaBand, JsonLd, faqSchema, appSchema } from "@/components/Sections";

export const metadata: Metadata = {
  title: { absolute: "Electrical Quote Software for Electricians | Quoteasily" },
  description: "Electrical quote software with a device takeoff, bid summary, proposals, e-signature, invoices and receivables. Built only for electrical contractors.",
  alternates: { canonical: "/" },
  openGraph: { url: "/", title: "Quoteasily | Takeoff, Quotes and Invoices for Electricians" },
};

const FAQS = [
  { q: "What is electrical quote software?", a: "It turns a walk-through or plan into a priced quote. Count devices and circuits, add wire, conduit, boxes, breakers and labor, then send a proposal the customer can sign." },
  { q: "Does Quoteasily calculate materials from device counts?", a: "Yes. In the takeoff, one row is one circuit. Enter the point count, wiring method, wire size, breaker and run length, and the quote adds cable, raceway, boxes, plates, fittings, the breaker and labor." },
  { q: "Can I use it instead of Excel?", a: "Yes. Spreadsheet assemblies and lookup tables get messy to maintain. Quoteasily gives you an electrical library, takeoff catalog, assemblies and templates, so you never start from a blank sheet." },
  { q: "Can I see my labor profit?", a: "Yes. The bid summary shows material, labor, overhead, lost time, profit and target margin. Adjust labor or material sell prices by phase before you send." },
  { q: "Can I invoice and track payments?", a: "Yes, on Pro. An accepted quote becomes an invoice, you record payments, and Receivables shows aging by customer with printable statements." },
  { q: "Is it only for electrical work?", a: "Yes. Quoteasily is electrical quotation software. The library, takeoff catalog, assemblies and templates are all electrical." },
  { q: "Is there a free plan?", a: "Yes. Free includes 10 quotes a month for one person, branded PDFs, e-signature and the electrical takeoff. No credit card needed." },
  { q: "Do I need to install anything?", a: "No. Quoteasily is electrician quote software that runs in a browser on a phone, tablet or computer, so you can quote from the job site. It is not an offline app." },
];

export default function Home() {
  return (
    <>
      <JsonLd data={appSchema("Quoteasily", "Quoting and estimating software for electrical contractors.", SITE.url)} />
      <JsonLd data={faqSchema(FAQS)} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: SITE.name, url: SITE.url, logo: `${SITE.url}/logo.png` }} />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: SITE.name, url: SITE.url }} />
      <Hero
        eyebrow="Electrical quoting and estimating software"
        h1="Electrical Quote Software Built From the Takeoff"
        sub="Count devices, let wire, conduit, boxes, breakers and labor follow, check your margin and send a quote your customer can sign. Built as electrician quote software for small electrical contractors, not every trade."
        job="electrical"
      />
      <Pains
        title="Where electrical quotes leak time and margin"
        items={[
          { t: "Spreadsheets that fight back", d: "Assemblies and lookups get rebuilt in Excel, then typed again into a proposal. One broken formula changes your price." },
          { t: "Bids that look good but do not pay", d: "Without overhead and lost time, a thin margin stays hidden until the job is done. Labor profit is easy to miss." },
          { t: "Money chases slowly", d: "Unpaid invoices live in spreadsheets, so overdue balances surface late." },
        ]}
      />
      <section className="mx-auto max-w-7xl px-5 pb-16 sm:pb-24">
        <h2 className="mb-4 max-w-2xl font-display text-[28px] leading-tight font-medium tracking-[-0.02em] sm:text-4xl">Made for small crews and residential work</h2>
        <p className="max-w-3xl text-ink">Most electrical contractors do not need a heavy enterprise system. You need a fast way to count points, price the job, protect your margin and get paid. Quoteasily starts you with an electrical library, takeoff catalog, assemblies and templates, so your evenings go to the next job instead of maintaining lookup tables. Renovations, service upgrades, panel changes and small commercial fit-outs all follow one path: count, review, send, sign. Quote from the driveway, and the signed PDF is waiting before you reach the next job. Your customer gets a clear scope, options and warranty in one link, which means fewer callbacks and fewer disputes.</p>
      </section>
      <section className="mx-auto max-w-7xl px-5 pb-16 sm:pb-24">
        <p className="kicker">Electrical quotation software, estimating and bidding</p>
        <h2 className="mt-3 mb-8 max-w-2xl font-display text-[28px] leading-tight font-medium sm:mb-10 tracking-[-0.02em] sm:text-4xl">One electrical workflow, from device count to signed quote</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => (
            <div key={g} className="rounded-2xl border border-line p-5 sm:p-6">
              <h3 className="mb-4 font-medium">{GROUPS[g]}</h3>
              <ul className="flex flex-wrap gap-2">
                {PAGES.filter((p) => p.group === g).map((p) => (
                  <li key={p.slug}>
                    <Link href={`/${p.slug}`} className="block rounded-md border border-line px-3 py-1.5 text-sm text-ink transition-colors duration-150 hover:border-ink hover:bg-paper">{p.nav}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <Features
        title="What good electrical quotation software needs to get right"
        items={[
          { t: "Electrical takeoff", d: "Count receptacles, switches, lights or a dedicated circuit and switch between NM, MC, EMT and PVC. Materials and labor follow." },
          { t: "Bid summary", d: "See material, labor, overhead, lost time, profit and target margin before you send, with labor profit shown next to material profit." },
          { t: "Proposals and signatures", d: "Scope, options, exclusions, warranty and a link the customer can accept and sign. Both sides get the signed PDF." },
          { t: "Invoices, aging and statements", d: "On Pro, accepted quotes become invoices. Record payments, see who is late and print statements with optional finance charges." },
        ]}
      />
      <Steps />
      <Faqs items={FAQS} />
      <CtaBand title="Start with electrical quote software that works from the driveway" />
    </>
  );
}