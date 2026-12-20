import { GROUPS, PAGES, label } from "@/lib/pages";
import { SITE } from "@/lib/site";
import { TRUST_PAGES } from "@/lib/trust";

// Plain-text site map for AI assistants (llmstxt.org); Google Search ignores it
export function GET() {
  const sections = (Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map(
    (g) =>
      `## ${GROUPS[g]}\n\n` +
      PAGES.filter((p) => p.group === g)
        .map((p) => `- [${label(p.keyword)}](${SITE.url}/${p.slug}): ${p.description}`)
        .join("\n"),
  );
  const body = [
    "# ElStacks",
    "",
    "> Electrical quoting and estimating software. Count devices, let wire and materials follow, send an electrical quote, get it signed online, invoice it and track receivables.",
    "",
    `- [Home](${SITE.url}): Electrical quoting software for electricians`,
    `- [Pricing](${SITE.url}/pricing): Pro and Team plans, each with a 3-day free trial`,
    "",
    ...sections.flatMap((s) => [s, ""]),
    "## Company",
    "",
    ...TRUST_PAGES.map((p) => `- [${p.nav}](${SITE.url}/${p.slug}): ${p.description}`),
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
