import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { TRUST_PAGES } from "@/lib/trust";
import { JsonLd, breadcrumbSchema, faqSchema } from "@/components/Sections";
import { PageIntro } from "@/components/Prose";

const page = TRUST_PAGES.find((p) => p.slug === "faq")!;

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: page.description,
  alternates: { canonical: "/faq" },
  openGraph: { title: "Frequently Asked Questions | ElStacks", description: page.description, url: "/faq" },
};

// Answers describe only what the app does today. Check apps/app before adding one.
const GROUPS: { title: string; items: { q: string; a: string }[] }[] = [
  {
    title: "Getting started",
    items: [
      { q: "What is ElStacks?", a: "Electrical quoting and estimating software. You build a quote from your own price book or a device takeoff, send it to your customer, and they accept and sign online. An accepted quote can become an invoice on Pro." },
      { q: "Do I need to install anything?", a: "No. ElStacks runs in your web browser and is laid out for phones first. It needs an internet connection to save and send; it is not an offline app." },
      { q: "How do I sign up, and does it cost anything?", a: "Sign up with an email and password or with Google. Pro and Team start with a 3-day free trial, then bill monthly; you can cancel any time. Plans are on the pricing page." },
      { q: "Is it only for electrical work?", a: "Yes. The starter price book, takeoff catalog, assemblies and quote template are electrical. The takeoff includes NM, MC, EMT and PVC wiring methods, devices, raceway, breakers and electrical labor." },
    ],
  },
  {
    title: "Takeoff, estimating and bidding",
    items: [
      { q: "How does the electrical takeoff work?", a: "One row is one circuit. Enter the point type and count, wiring method, wire size, breaker, average branch length and home-run length. The takeoff returns devices, boxes, plates, cable or conductors, raceway, fittings, breakers and labor." },
      { q: "Can I switch wiring methods and wire sizes?", a: "Yes. Change a circuit between NM cable, MC cable, EMT conduit and PVC conduit, or change the AWG. The materials and labor recalculate immediately." },
      { q: "How does the bid summary work?", a: "It separates direct materials, labor, overhead, lost time, total cost, profit and margin. It compares the quote to your target margin and shows the sell price needed to hit it. Those assumptions are internal and are not printed for the customer." },
      { q: "What documents can I print?", a: "A bid summary, job phase summary, material list, quote request and purchase order. The quote request and purchase order use material quantities and can include a vendor name." },
      { q: "Are reports and assemblies reusable?", a: "Yes. Assemblies can carry variables and formulas, and the quote builder lets you insert them or start from a template. Save a quote as a template from the three-dot menu." },
    ],
  },
  {
    title: "Quotes and signatures",
    items: [
      { q: "How do I send a quote to a customer?", a: "Send it by email from the app, or share the customer link by text message or WhatsApp. The customer opens the link on any device without an account." },
      { q: "How does the signature work?", a: "The customer draws a signature on screen. We record their name, the signature image, the time, and their IP address and browser, and email a signed PDF. Whether an e-signature is legally binding depends on where you work and the job, so ask a professional about large or regulated contracts." },
      { q: "Can I offer good, better and best options?", a: "Yes, on Pro. Add up to four options with their own lines; the customer picks one when they accept. Tax, discount and deposit are shared across the options." },
      { q: "Can I see whether my customer has opened the quote?", a: "Yes. The quote moves to Viewed when the customer opens the link. Your own previews do not count as views." },
      { q: "What if my customer doesn't reply?", a: "On Pro, ElStacks can send automatic follow-up emails 3 and 7 days after you send. A quote is marked expired after its valid-until date." },
      { q: "Can I change a quote after sending it?", a: "Yes. If the customer has signed, changing items or prices clears their signature and sets the quote back to Sent, so they approve the new version. An invoiced quote is locked until you void its invoice." },
    ],
  },
  {
    title: "Invoices and receivables",
    items: [
      { q: "Can I turn a quote into an invoice?", a: "Yes, on Pro. Once a quote is accepted, create an invoice from it. The invoice copies the accepted scope, and the quote's items and prices are locked while that invoice exists." },
      { q: "Does ElStacks take payments?", a: "No. Customers pay you directly. You record each payment against the invoice so you can see what is paid and what is still owed. ElStacks never holds or moves your money." },
      { q: "What is in Receivables?", a: "Open invoices by customer, aging buckets, current and overdue totals, search, sort, the open invoice list, CSV export for owners and admins, and printable statements." },
      { q: "How do statements and finance charges work?", a: "A statement lists a customer's open invoices and the payments received in the date range you choose. If you turn finance charges on in Settings, it also shows a charge for overdue balances based on your monthly rate and grace period. The charge is calculated for the statement; it does not change the invoice balance." },
    ],
  },
  {
    title: "Your data and your team",
    items: [
      { q: "Can I export my data?", a: "Yes. Export your price book and customers as CSV, each quote as a PDF, and invoices as a CSV for QuickBooks. Owners and admins can run the exports." },
      { q: "Who can see my quotes and customers?", a: "Only the people you invite to your business. Each business's data is kept separate from every other business. A customer can open only the quote link you send them." },
      { q: "Can my team use it?", a: "Yes. Team covers up to five people with roles: owners and admins manage the business, estimators build and send quotes, and viewers can look but not change anything." },
      { q: "Do you sell my data?", a: "No. We don't sell personal data and we don't run ads. The privacy policy lists what we collect and which providers help us run the service." },
      { q: "How do I delete my account or my data?", a: "Write to us from the email address on your account using the contact form and choose \"A privacy or data request\". We will delete it, apart from anything we are legally required to keep." },
    ],
  },
];

export default function Faq() {
  return (
    <>
      <JsonLd data={faqSchema(GROUPS.flatMap((g) => g.items))} />
      <JsonLd data={breadcrumbSchema([["FAQ", "/faq"]])} />
      <PageIntro kicker="FAQ" title="Frequently asked questions">
        How ElStacks works for electrical contractors, what it does and doesn&rsquo;t do, and what happens to your data.
      </PageIntro>
      <div className="px-5 py-12 sm:py-16">
      <div className="mx-auto max-w-3xl space-y-12">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="mb-4 font-display text-2xl font-medium tracking-[-0.02em]">{g.title}</h2>
            <div className="divide-y divide-line rounded-xl border border-line">
              {g.items.map((f) => (
                <details key={f.q} className="group p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="text-xl text-ink transition-transform duration-150 group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 leading-7 text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
        <section className="rounded-2xl border border-line bg-paper p-7">
          <h2 className="font-display text-xl font-medium">Still have a question?</h2>
          <p className="mt-2 text-muted">Send us a message and we&rsquo;ll reply by email.</p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link href="/contact" className="btn-primary">Contact us</Link>
            <a href={SITE.signupUrl} className="btn-ghost">Get started</a>
          </div>
        </section>
      </div>
      </div>
    </>
  );
}
