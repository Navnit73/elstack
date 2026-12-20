import type { Metadata } from "next";
import Link from "next/link";
import { GROUPS, PAGES, label } from "@/lib/pages";

export const metadata: Metadata = { title: "Page not found" };

const POPULAR = ["electrical-quote-software", "electrical-contractor-quoting-software", "electrical-estimating-software", "quoting-software-for-electrician"];

export default function NotFound() {
  return (
    <>
      <section className="bg-ink px-5 py-16 text-white sm:py-24">
        <div className="mx-auto max-w-3xl">
          <p className="font-mono text-sm text-amber">404</p>
          <h1 className="mt-4 font-display text-4xl leading-[1.08] font-medium tracking-[-0.03em] sm:text-5xl">This page isn&rsquo;t on the quote</h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-white/75">
            The link may be old or mistyped. Head back home, see pricing, or pick the page closest to what you were after.
          </p>
          <div className="mt-8 flex gap-3">
            <Link href="/" className="btn-primary flex-1 sm:flex-none">Back to home</Link>
            <Link href="/pricing" className="btn-ghost-dark flex-1 sm:flex-none">See pricing</Link>
          </div>
          <h2 className="mt-12 text-sm font-medium text-white/70">Popular pages</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {POPULAR.map((slug) => {
              const p = PAGES.find((x) => x.slug === slug)!;
              return (
                <li key={slug}>
                  <Link href={`/${slug}`} className="flex items-center justify-between rounded-xl border border-line bg-white px-4 py-3 text-ink transition-colors duration-150 hover:border-amber">
                    <span className="font-medium">{label(p.keyword)}</span>
                    <span aria-hidden className="text-muted">→</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-16 md:grid-cols-3">
        {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => (
          <div key={g}>
            <h2 className="mb-3 font-medium">{GROUPS[g]}</h2>
            <ul className="flex flex-wrap gap-2">
              {PAGES.filter((p) => p.group === g).map((p) => (
                <li key={p.slug}>
                  <Link href={`/${p.slug}`} className="block rounded-md border border-line px-3 py-1.5 text-sm transition-colors duration-150 hover:border-ink hover:bg-paper">{p.nav}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </>
  );
}
