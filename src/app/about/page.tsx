import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { TRUST_PAGES } from "@/lib/trust";
import { JsonLd, breadcrumbSchema } from "@/components/Sections";
import { PageIntro, Prose } from "@/components/Prose";

const page = TRUST_PAGES.find((p) => p.slug === "about")!;

export const metadata: Metadata = {
  title: "About Quoteasily",
  description: page.description,
  alternates: { canonical: "/about" },
  openGraph: { title: "About Quoteasily | Quoteasily", description: page.description, url: "/about" },
};

export default function About() {
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "AboutPage", name: "About Quoteasily", url: `${SITE.url}/about`, about: { "@type": "Organization", name: SITE.name, url: SITE.url } }} />
      <JsonLd data={breadcrumbSchema([["About", "/about"]])} />
      <PageIntro kicker="About" title="Electrical quoting software built for the job site">
        Quoteasily helps electrical contractors count the work, price the materials and labor, send a professional quote from the phone and get it signed, without a spreadsheet and a separate proposal document.
      </PageIntro>
      <Prose>
        <h2>What Quoteasily does</h2>
        <p>Quoteasily is a web app at <a href={SITE.appUrl}>app.quoteasily.com</a>. It is set up for electrical work. You build a quote from your own price book or an electrical takeoff, send it, and your customer accepts it online. There is nothing to install: it runs in the browser on a phone, tablet or computer.</p>
        <ul>
          <li><strong>Electrical takeoff.</strong> Count receptacles, switches, lights or a dedicated circuit. Choose NM, MC, EMT or PVC and the wire size. The takeoff adds cable or conductors, raceway, boxes, plates, fittings, breakers and labor.</li>
          <li><strong>Price book and assemblies.</strong> Save devices, wire, conduit, breakers, labor rates, markups and SKUs. Reuse panel upgrades, receptacle circuits, lighting circuits, dedicated circuits and EV charger circuits with your own quantities and formulas.</li>
          <li><strong>Bid summary.</strong> See material cost, labor, overhead, lost time, profit and margin against your target. Adjust labor or material sell prices for the whole quote or by phase.</li>
          <li><strong>Estimate documents.</strong> Print a bid summary, job phase summary, material list, quote request or purchase order from the estimate.</li>
          <li><strong>Proposals and signatures.</strong> Scope, options, exclusions, warranty and terms go out on a customer link. The customer accepts and signs with a finger, and both sides get the signed PDF.</li>
          <li><strong>Invoices and receivables.</strong> On Pro, turn an accepted quote into an invoice and record the payments you receive. Receivables shows open invoices by customer, aging, statements, search, sort, print and CSV export.</li>
          <li><strong>Team and reports.</strong> Invite your crew with roles, follow the pipeline and win rate, and export invoices to QuickBooks CSV on Team.</li>
        </ul>
        <p>The starter price book, takeoff catalog, assemblies and quote template are electrical only. They are starting points: every price, description, formula and term is yours to change.</p>

        <h2>Who it is for</h2>
        <p>Owner-operators, small crews and estimators who quote electrical work themselves, often from a truck or a customer&rsquo;s driveway. If you write quotes in a spreadsheet, a notes app or a word processor today, Quoteasily is meant to replace that with something faster and more consistent.</p>

        <h2>What Quoteasily is not</h2>
        <ul>
          <li><strong>It does not take payments.</strong> Your customers pay you directly, by whatever method you already use. Quoteasily lets you record those payments against an invoice. It never holds or moves your money.</li>
          <li><strong>It is not electrical design software.</strong> It does not perform load calculations, lighting design or code compliance. You remain responsible for the design and the quantities you enter.</li>
          <li><strong>It does not apply finance charges to invoices automatically.</strong> If you turn finance charges on, statements calculate and show a charge for overdue balances. The charge is calculated for the statement; it does not change the invoice balance.</li>
          <li><strong>It is not accounting software.</strong> It exports data you can use in QuickBooks, but it does not replace your books.</li>
          <li><strong>It is not legal, tax or engineering advice.</strong> You are responsible for your prices, your taxes and the terms in your quotes. The starter terms are a template, so have them reviewed for your business and location.</li>
        </ul>

        <h2>How we handle your information</h2>
        <p>Each business&rsquo;s data is kept separate from every other business, and your customers only ever see the quote link you send them. You can export your price book, customers and quotes. Read the <Link href="/privacy-policy">privacy policy</Link> for exactly what we collect and who we share it with.</p>

        <h2>Get in touch</h2>
        <p>We read every message, and product feedback shapes what we build next. Use the <Link href="/contact">contact form</Link> or check the <Link href="/faq">FAQ</Link> first. To try it, <a href={SITE.signupUrl}>create a free account</a>.</p>
      </Prose>
    </>
  );
}
