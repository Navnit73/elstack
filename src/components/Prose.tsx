import type { ReactNode } from "react";

/** Title band shared by the about, FAQ, privacy and terms pages (same look as /pricing). */
export function PageIntro({ kicker, title, children, wide }: { kicker?: string; title: string; children?: ReactNode; wide?: boolean }) {
  return (
    <section className="bg-ink px-5 py-14 text-white sm:py-20">
      <div className={`mx-auto ${wide ? "max-w-5xl" : "max-w-3xl"}`}>
        {kicker && <p className="kicker text-amber">{kicker}</p>}
        <h1 className="mt-3 font-display text-4xl leading-[1.08] font-medium tracking-[-0.03em] sm:text-5xl">{title}</h1>
        {children && <p className="mt-5 max-w-2xl text-lg leading-8 text-white/75">{children}</p>}
      </div>
    </section>
  );
}

/** Long-form text: plain h2/h3/p/ul/a elements get typography, so page copy stays ordinary JSX. */
export function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="px-5 py-12 sm:py-16">
      <div className="mx-auto max-w-3xl [&_a]:font-medium [&_a]:text-ink [&_a]:underline [&_a]:decoration-amber [&_a]:decoration-2 [&_a]:underline-offset-4 [&_h2]:mt-12 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-medium [&_h2]:tracking-[-0.02em] [&_h2:first-child]:mt-0 [&_h3]:mt-6 [&_h3]:font-medium [&_li]:leading-7 [&_li]:text-muted [&_p]:mt-4 [&_p]:leading-7 [&_p]:text-muted [&_strong]:font-medium [&_strong]:text-ink [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
        {children}
      </div>
    </div>
  );
}
