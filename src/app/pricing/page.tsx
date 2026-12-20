import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { Faqs, JsonLd, faqSchema, breadcrumbSchema } from "@/components/Sections";

export const metadata: Metadata = {
  title: "Pricing: Electrical Quoting Software From Free",
  description: "Simple pricing for electrical quoting software. Start free with the electrical takeoff, upgrade for unlimited quotes, invoices and receivables.",
  alternates: { canonical: "/pricing" },
  openGraph: { url: "/pricing", title: "Pricing: Electrical Quoting Software From Free | Quoteasily" },
};

// Must match the Dodo Payments products (Pro pdt_0Ntq2bQ6O2eUXU0Ap3qWe, Team pdt_0Ntq3DCS49ajcLzG9DQTE) and apps/app BillingPanel.
const PLANS = [
  { name: "Free", price: "$0", note: "forever", features: ["10 quotes / month", "Electrical takeoff", "Branded PDFs", "E-signature", "Bid summary & documents"], cta: "Start free" },
  { name: "Pro", price: "$50", note: "per month", features: ["Unlimited quotes", "Automatic follow-ups", "Good / better / best options", "Quote to invoice", "Invoices & receivables"], cta: "Start Pro", featured: true },
  { name: "Team", price: "$79", note: "per month, 5 users", features: ["Everything in Pro", "Up to 5 users with roles", "Reports", "QuickBooks CSV, calendar and webhooks"], cta: "Start Team" },
];

const INCLUDED = [
  ["Electrical takeoff", "Count devices by circuit and let cable, conduit, boxes, plates, breakers, fittings and labor follow."],
  ["Bid summary and documents", "Check materials, labor, overhead, lost time and profit. Print a bid summary, phase summary, material list, quote request or purchase order."],
  ["Proposals and e-signature", "Scope, options, exclusions, warranty and terms go out on a customer link. They accept and sign from any phone."],
  ["Price book and assemblies", "Save your devices, wire, conduit, breakers and labor rates once. Reuse common circuits with your own quantities and formulas."],
  ["Invoices and receivables", "Accepted quotes become invoices on Pro. Record payments, see aging by customer, print statements and export CSV."],
  ["Your data", "Export your price book and customers to CSV, download any quote as a PDF, and keep your own customer list."],
] as const;

const FAQS = [
  { q: "Can I cancel anytime?", a: "Yes. Plans are month-to-month and you can cancel from your account." },
  { q: "Do I need a credit card for the free plan?", a: "No. Sign up with an email and start quoting. The free plan includes 10 quotes a month for one person." },
  { q: "Can I switch plans later?", a: "Yes. Switching between Pro and Team takes effect right away, and the price difference is prorated. To move to Free, cancel and keep your paid plan until the end of the month you paid for." },
  { q: "What happens when I hit the free quote limit?", a: "Your existing quotes stay live and clients can still sign them. You can send new quotes again next month or upgrade to Pro for unlimited quotes." },
  { q: "Is the takeoff and bid summary extra?", a: "No. The electrical takeoff, bid summary, estimate documents and reusable assemblies are available on every plan, including Free." },
  { q: "Are there setup or per-quote fees?", a: "No. There are no setup fees and no per-quote charges." },
];

export default function Pricing() {
  return (
    <>
      <section className="bg-ink px-5 py-14 text-center text-white sm:py-20">
        <h1 className="font-display text-4xl font-medium tracking-[-0.03em] sm:text-5xl">Simple pricing for electrical quoting</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-white/75">No contracts, no setup fees. Start free with the takeoff and bid summary. Upgrade when the volume, invoices or team need it.</p>
      </section>
      <section className="mx-auto grid max-w-6xl gap-5 px-5 py-12 sm:py-16 md:grid-cols-3">
        {PLANS.map((p) => (
          <div key={p.name} className={`flex flex-col rounded-2xl border p-7 ${p.featured ? "border-amber bg-ink text-white ring-4 ring-amber/40" : "border-line"}`}>
            <h2 className="text-xl font-medium">{p.name}</h2>
            <p className="mt-4"><span className="font-mono text-4xl font-medium tabular-nums">{p.price}</span> <span className={p.featured ? "text-white/70" : "text-muted"}>{p.note}</span></p>
            <ul className="mt-6 flex-1 space-y-2.5">
              {p.features.map((f) => <li key={f} className="flex gap-2 text-sm"><span className={p.featured ? "text-amber" : "text-ok"}>✓</span>{f}</li>)}
            </ul>
            <a href={SITE.signupUrl} className={`${p.featured ? "btn-primary" : "btn-ghost"} mt-8`}>{p.cta}</a>
          </div>
        ))}
      </section>
      <section className="border-y border-line bg-paper">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div>
            <h2 className="font-display text-[28px] leading-tight font-medium tracking-[-0.02em] sm:text-4xl">Every plan works the electrical job</h2>
            <p className="mt-4 leading-7 text-muted">
              The free plan is a working electrical quoting tool, not a trial. Upgrade when you send more quotes than the free
              allowance, want follow-ups, options and invoices, or bring your crew and office staff onto one account.
            </p>
          </div>
          <dl className="grid gap-x-10 sm:grid-cols-2">
            {INCLUDED.map(([t, d]) => (
              <div key={t} className="border-t border-line py-5">
                <dt className="font-medium">{t}</dt>
                <dd className="mt-1 leading-7 text-muted">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <JsonLd data={faqSchema(FAQS)} />
      <JsonLd data={breadcrumbSchema([["Pricing", "/pricing"]])} />
      <Faqs items={FAQS} />
    </>
  );
}
