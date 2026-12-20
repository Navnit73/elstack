import Link from "next/link";
import { GROUPS, PAGES } from "@/lib/pages";
import { SITE } from "@/lib/site";
import { Logo } from "./Logo";
import { MobileMenu } from "./MobileMenu";

const groups = (Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((g) => ({
  key: g,
  label: GROUPS[g],
  pages: PAGES.filter((p) => p.group === g),
}));

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-5 lg:gap-12">
        <Logo />
        <nav aria-label="Main" className="hidden flex-1 items-center gap-1 lg:flex">
          {groups.map((g) => (
            <div key={g.key} className="group relative">
              <button className="rounded-md px-3 py-2 text-[15px] text-ink hover:bg-paper" aria-haspopup="true">
                {g.label}
                <span aria-hidden className="ml-1 text-muted">▾</span>
              </button>
              <div className="invisible absolute left-0 top-full pt-2 opacity-0 transition-opacity duration-200 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                <ul className={`grid gap-x-4 rounded-xl border border-line bg-white p-3 ${g.pages.length > 8 ? "w-[34rem] grid-cols-2" : "w-64"}`}>
                  {g.pages.map((p) => (
                    <li key={p.slug}>
                      <Link href={`/${p.slug}`} className="block rounded-md px-3 py-2 text-sm text-muted hover:bg-paper hover:text-ink">
                        {p.nav}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
          <Link href="/pricing" className="rounded-md px-3 py-2 text-[15px] text-ink hover:bg-paper">Pricing</Link>
        </nav>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <a href={SITE.loginUrl} className="px-3 py-2 text-[15px] font-medium hover:underline decoration-amber decoration-2 underline-offset-4">Log in</a>
          <a href={SITE.signupUrl} className="btn-primary h-9 min-w-36 px-6 text-sm">Get started</a>
        </div>
        <a href={SITE.signupUrl} className="btn-primary ml-auto h-10 min-w-32 px-5 text-sm lg:hidden">Get started</a>
        <MobileMenu groups={groups.map((g) => ({ label: g.label, links: g.pages.map((p) => [p.slug, p.nav] as const) }))} />
      </div>
    </header>
  );
}
