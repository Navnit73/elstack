"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Group = { label: string; links: readonly (readonly [string, string])[] };

export function MobileMenu({ groups }: { groups: Group[] }) {
  const pathname = usePathname();
  return (
    // key resets the <details> so the menu closes after navigating
    <details key={pathname} data-menu className="group lg:hidden">
      <summary
        aria-label="Open menu"
        className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg border border-line [&::-webkit-details-marker]:hidden"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
          <path className="group-open:hidden" d="M2 5h14M2 9h14M2 13h14" />
          <path className="hidden group-open:block" d="M4 4l10 10M14 4L4 14" />
        </svg>
      </summary>
      <nav aria-label="Mobile" className="fixed inset-x-0 top-16 bottom-0 overflow-y-auto overscroll-contain bg-white px-5 pb-10">
        <div className="divide-y divide-line">
          {groups.map((g) => (
            <details key={g.label} className="group/sub py-1">
              <summary className="flex h-14 cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
                {g.label}
                <span aria-hidden className="text-muted transition-transform duration-150 group-open/sub:rotate-180">▾</span>
              </summary>
              <ul className="grid grid-cols-2 gap-x-4 pb-4">
                {g.links.map(([slug, nav]) => (
                  <li key={slug}>
                    <Link href={`/${slug}`} className="block py-2.5 text-[15px] text-muted active:text-ink">{nav}</Link>
                  </li>
                ))}
              </ul>
            </details>
          ))}
          <Link href="/pricing" className="flex h-14 items-center font-medium">Pricing</Link>
        </div>
      </nav>
    </details>
  );
}
