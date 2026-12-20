import { notFound } from "next/navigation";
import { PAGES, getPage, label } from "@/lib/pages";
import { ogImage, ogSize } from "@/lib/og";

export const alt = "Quoteasily electrical quoting software";
export const size = ogSize;
export const contentType = "image/png";

export function generateStaticParams() {
  return PAGES.map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const page = getPage((await params).slug);
  if (!page) notFound();
  return ogImage(label(page.keyword), page.h1);
}
