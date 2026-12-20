import Link from "next/link";
import { GROUPS, PAGES, label } from "@/lib/pages";
import { TRUST_PAGES } from "@/lib/trust";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1fr_3fr]">
        <div>
          <span className="inline-block rounded-lg bg-white p-2"><Logo full /></span>
          <p className="mt-4 max-w-xs text-sm text-white/70">Electrical quoting and estimating software. Takeoff, quote, sign and invoice.</p>
          <Link href="/pricing" className="mt-4 inline-block text-sm font-semibold text-amber">See pricing →</Link>
        </div>
        <div className="grid gap-8 sm:grid-cols-3">
          {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => (
            <div key={g}>
              <p className="mb-3 text-sm font-semibold text-amber">{GROUPS[g]}</p>
              <ul className="space-y-2">
                {PAGES.filter((p) => p.group === g).map((p) => (
                  <li key={p.slug}><Link href={`/${p.slug}`} className="text-sm text-white/70 hover:text-white">{label(p.keyword)}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <nav aria-label="Company" className="border-t border-white/15 px-5 pt-6">
        <ul className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-6 gap-y-2">
          {TRUST_PAGES.map((p) => (
            <li key={p.slug}><Link href={`/${p.slug}`} className="text-sm text-white/70 hover:text-white">{p.nav}</Link></li>
          ))}
        </ul>
      </nav>
      <p className="py-6 text-center text-xs text-white/60">© 2026 Quoteasily. All rights reserved.</p>
    </footer>
  );
}
