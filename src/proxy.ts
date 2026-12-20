import { NextResponse, type NextRequest } from "next/server";
import { PAGES } from "@/lib/pages";
import { TRUST_PAGES } from "@/lib/trust";

const KNOWN = new Set(["pricing", "opengraph-image", "robots.txt", "sitemap.xml", "icon.png", "favicon.ico", "llms.txt", "logo.png", "apple-icon.png", "manifest.webmanifest", ...PAGES.map((p) => p.slug), ...TRUST_PAGES.map((p) => p.slug)]);

// Unknown slugs must 404 before streaming starts; a streamed notFound() would send 200.
export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.slice(1);
  if (KNOWN.has(slug)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/__not-found/x", request.url));
}

export const config = { matcher: "/:slug" };
