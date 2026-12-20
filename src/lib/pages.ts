import { GROUPS, type LandingPage } from "./landing/shared.ts";
import { QUOTING } from "./landing/quoting.ts";
import { ESTIMATING } from "./landing/estimating.ts";

export { GROUPS };
export type { LandingPage };

// Quoteasily is an electrical-only product, so every landing page is about electrical quoting,
// or estimating. Cap: 20 keyword pages, each owning one distinct intent.
const RAW: Omit<LandingPage, "related">[] = [...QUOTING, ...ESTIMATING];

const withRelated = (pages: Omit<LandingPage, "related">[]): LandingPage[] => pages.map((page) => {
  const sameGroup = pages.filter((p) => p.group === page.group && p.slug !== page.slug);
  const others = pages.filter((p) => p.group !== page.group && p.slug !== page.slug);
  return { ...page, related: [...sameGroup, ...others].slice(0, 4).map((p) => p.slug) };
});

export const PAGES: LandingPage[] = withRelated(RAW);

export const getPage = (slug: string) => PAGES.find((p) => p.slug === slug);

// Sentence-case a keyword for display, keeping acronyms upper-case
export const label = (k: string) =>
  k.replace(/^\w/, (c) => c.toUpperCase()).replace(/\b(hvac|ai|cpq|crm|ev)\b/gi, (s) => s.toUpperCase());

// Append the brand only when the full title still fits in ~60 characters
export const pageTitle = (t: string) => (t.length + 13 <= 60 ? `${t} | Quoteasily` : t);
