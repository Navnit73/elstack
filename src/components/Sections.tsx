import Link from "next/link";
import { getPage, label } from "@/lib/pages";
import { SITE, type JobKey } from "@/lib/site";
import { QuoteMockup } from "./QuoteMockup";

type Item = { t: string; d: string };

export function Hero({ eyebrow, h1, sub, job }: { eyebrow: string; h1: string; sub: string; job: JobKey }) {
  return (
    <section className="bg-ink text-white">
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] items-center gap-12 px-5 pt-12 pb-16 sm:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:py-24">
        <div>
          <p className="kicker text-amber before:bg-amber">{eyebrow}</p>
          <h1 className="mt-4 font-display text-4xl leading-[1.08] font-medium tracking-[-0.03em] sm:text-5xl xl:text-[56px]">{h1}</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/75 sm:mt-6 sm:text-lg sm:leading-8">{sub}</p>
          <div className="mt-8 flex gap-3">
            <a href={SITE.signupUrl} className="btn-primary flex-1 sm:flex-none">Get started</a>
            <Link href="/pricing" className="btn-ghost-dark flex-1 sm:flex-none">See pricing</Link>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/70">
            {["3-day free trial", "Cancel any time", "Signs on any phone"].map((t) => <li key={t} className="flex items-center gap-1.5"><span aria-hidden className="text-amber">✓</span>{t}</li>)}
          </ul>
        </div>
        <QuoteMockup job={job} />
      </div>
    </section>
  );
}

function Heading({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-8 max-w-2xl sm:mb-10">
      <p className="kicker">{kicker}</p>
      <h2 className="mt-3 font-display text-[28px] leading-tight font-medium tracking-[-0.02em] sm:text-4xl">{title}</h2>
    </div>
  );
}

export function Pains({ items, title }: { items: Item[]; title: string }) {
  return (
    <section className="mx-auto max-w-7xl px-5 py-16 sm:py-24">
      <Heading kicker="The problem" title={title} />
      <div className="grid gap-8 md:grid-cols-3">
        {items.map((p) => (
          <div key={p.t} className="border-t-4 border-amber pt-5">
            <h3 className="text-lg font-medium">{p.t}</h3>
            <p className="mt-2 leading-7 text-muted">{p.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Features({ items, title }: { items: Item[]; title: string }) {
  return (
    <section className="bg-paper">
      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-16 sm:py-24 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
        <Heading kicker="What you get" title={title} />
        <dl className="grid gap-x-10 sm:grid-cols-2">
          {items.map((f) => (
            <div key={f.t} className="border-t border-line py-6">
              <dt className="font-medium">{f.t}</dt>
              <dd className="mt-2 leading-7 text-muted">{f.d}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

const STEPS: Item[] = [
  { t: "Count it", d: "Use the electrical takeoff for devices, circuits, wire and labor, or start from your own price book." },
  { t: "Send it", d: "Text or email a branded quote link. See the moment it's opened." },
  { t: "Get the yes", d: "The client accepts and signs online from any phone, and you both get the signed PDF." },
];

export function Steps() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-16 sm:py-24">
      <Heading kicker="How it works" title="From device count to signed electrical quote" />
      <ol className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.t} className="rounded-xl bg-ink p-6 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber font-mono text-sm font-semibold text-ink">{i + 1}</span>
            <h3 className="mt-3 text-xl font-medium">{s.t}</h3>
            <p className="mt-2 text-white/70">{s.d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

/** A real sample quote for the page's trade, priced from the app's starter price book. */
export function WorkedExample({ title, intro, lines, note }: { title: string; intro: string; lines: [desc: string, qty: number, unit: string, price: number][]; note: string }) {
  const subtotal = lines.reduce((sum, [, qty, , price]) => sum + Math.round(qty * price * 100), 0) / 100;
  return (
    <section className="mx-auto max-w-4xl px-5 py-16 sm:py-24">
      <Heading kicker="Worked example" title={title} />
      <p className="-mt-4 mb-6 max-w-2xl leading-7 text-muted">{intro}</p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-paper text-muted">
            <tr><th className="px-4 py-3 font-medium">Line</th><th className="px-4 py-3 text-right font-medium">Qty</th><th className="px-4 py-3 text-right font-medium">Unit price</th><th className="px-4 py-3 text-right font-medium">Total</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {lines.map(([desc, qty, unit, price]) => (
              <tr key={desc}>
                <td className="px-4 py-3">{desc}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">{qty.toLocaleString("en-US")} {unit}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">{usd(price)}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">{usd(Math.round(qty * price * 100) / 100)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="border-t-2 border-ink bg-amber-soft font-medium"><td className="px-4 py-3" colSpan={3}>Subtotal, before tax</td><td className="px-4 py-3 text-right font-mono tabular-nums">{usd(subtotal)}</td></tr></tfoot>
        </table>
      </div>
      <p className="mt-4 text-sm leading-6 text-muted">{note}</p>
    </section>
  );
}

// "[text](/slug)" in guide copy becomes an internal link
function withLinks(text: string) {
  return text.split(/(\[[^\]]+\]\(\/[^)]*\))/).map((part, i) => {
    const m = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/);
    return m ? <Link key={i} href={m[2]} className="font-medium text-ink underline decoration-amber decoration-2 underline-offset-4">{m[1]}</Link> : part;
  });
}

/** Practical, page-specific advice: how to price this kind of job. */
export function Guide({ title, body }: { title: string; body: string[] }) {
  return (
    <section className="bg-paper">
      <div className="mx-auto max-w-3xl px-5 py-16 sm:py-24">
        <Heading kicker="Pricing guide" title={title} />
        <div className="space-y-5 text-[17px] leading-8 text-ink/85">{body.map((p, i) => <p key={i}>{withLinks(p)}</p>)}</div>
      </div>
    </section>
  );
}

export function Faqs({ items, title = "Questions, answered" }: { items: { q: string; a: string }[]; title?: string }) {
  return (
    <section className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
      <h2 className="mb-8 text-center font-display text-3xl font-medium tracking-[-0.02em]">{title}</h2>
      <div className="divide-y divide-line rounded-xl border border-line">
        {items.map((f) => (
          <details key={f.q} className="group p-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
              {f.q}
              <span aria-hidden className="text-xl font-semibold text-ink transition-transform duration-150 group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Related({ slugs }: { slugs: string[] }) {
  const pages = slugs.map(getPage).filter((p) => p !== undefined);
  return (
    <section className="mx-auto max-w-7xl px-5 pb-20">
      <h2 className="mb-6 font-display text-2xl font-medium">Related solutions</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {pages.map((p) => (
          <Link key={p.slug} href={`/${p.slug}`} className="rounded-xl border border-line p-5 transition-colors hover:border-ink hover:bg-paper">
            <p className="font-medium">{label(p.keyword)}</p>
            <p className="mt-1 line-clamp-2 text-sm text-muted">{p.sub}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function CtaBand({ title }: { title: string }) {
  return (
    <section className="px-5 pb-20">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-2xl bg-ink px-6 py-10 text-white sm:px-8 sm:py-12 md:flex-row md:items-center md:px-12">
        <div>
          <h2 className="font-display text-[28px] leading-tight font-medium tracking-[-0.02em] sm:text-4xl">{title}</h2>
          <p className="mt-3 text-white/75">3-day free trial, cancel any time. Send your next electrical quote today</p>
        </div>
        <a href={SITE.signupUrl} className="btn-primary w-full sm:w-auto">Get started</a>
      </div>
    </section>
  );
}

export function JsonLd({ data }: { data: object }) {
  // Escape "<" so content can't close the script tag
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export const faqSchema = (faqs: { q: string; a: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

export const breadcrumbSchema = (trail: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [["Home", "/"] as [string, string], ...trail].map(([name, path], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: `${SITE.url}${path === "/" ? "" : path}`,
  })),
});

export const appSchema = (name: string, description: string, url: string) => ({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name,
  description,
  url,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
});
