import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PAGES, getPage, label, pageTitle } from "@/lib/pages";
import { SITE } from "@/lib/site";
import { Hero, Pains, Features, Steps, Faqs, Related, CtaBand, WorkedExample, Guide, JsonLd, faqSchema, appSchema, breadcrumbSchema } from "@/components/Sections";


export function generateStaticParams() {
  return PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const page = getPage((await params).slug);
  if (!page) return {};
  const title = pageTitle(page.title);
  return {
    title: { absolute: title },
    description: page.description,
    alternates: { canonical: `/${page.slug}` },
    openGraph: { title, description: page.description, url: `/${page.slug}`, type: "website", siteName: SITE.name },
  };
}

export default async function LandingPage({ params }: PageProps<"/[slug]">) {
  const page = getPage((await params).slug);
  if (!page) notFound();
  const kw = label(page.keyword);

  return (
    <>
      <JsonLd data={appSchema(`Quoteasily: ${kw}`, page.description, `${SITE.url}/${page.slug}`)} />
      <JsonLd data={faqSchema(page.faqs)} />
      <JsonLd data={breadcrumbSchema([[kw, `/${page.slug}`]])} />
      <Hero eyebrow={kw} h1={page.h1} sub={page.sub} job={page.job} />
      <Pains items={page.pains} title={page.headings?.pains ?? "What's costing you jobs right now"} />
      <Features items={page.features} title={page.headings?.features ?? "What you get with Quoteasily"} />
      {page.example && <WorkedExample {...page.example} />}
      {page.guide && <Guide {...page.guide} />}
      {!page.example && <Steps />}
      <Faqs items={page.faqs} title={page.headings?.faqs} />
      <Related slugs={page.related} />
      <CtaBand title="Send your next quote with Quoteasily" />
    </>
  );
}
