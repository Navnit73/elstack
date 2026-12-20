import type { MetadataRoute } from "next";
import { PAGES } from "@/lib/pages";
import { SITE } from "@/lib/site";
import { TRUST_PAGES } from "@/lib/trust";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, priority: 1 },
    { url: `${SITE.url}/pricing`, priority: 0.8 },
    ...PAGES.map((p) => ({ url: `${SITE.url}/${p.slug}`, priority: 0.9 })),
    ...TRUST_PAGES.map((p) => ({ url: `${SITE.url}/${p.slug}`, priority: 0.4 })),
  ];
}
