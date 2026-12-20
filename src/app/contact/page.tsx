import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { TRUST_PAGES } from "@/lib/trust";
import { JsonLd, breadcrumbSchema } from "@/components/Sections";
import { PageIntro } from "@/components/Prose";
import { ContactForm } from "./ContactForm";

const page = TRUST_PAGES.find((p) => p.slug === "contact")!;

export const metadata: Metadata = {
  title: "Contact Us",
  description: page.description,
  alternates: { canonical: "/contact" },
  openGraph: { title: "Contact Us | Quoteasily", description: page.description, url: "/contact" },
};

export default function Contact() {
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ContactPage", name: "Contact Quoteasily", url: `${SITE.url}/contact` }} />
      <JsonLd data={breadcrumbSchema([["Contact", "/contact"]])} />
      <PageIntro kicker="Contact" title="Talk to us" wide>
        Questions, a problem with your account, or an idea for the product? Send a message and we&rsquo;ll reply by email.
      </PageIntro>
      <div className="px-5 py-12 sm:py-16">
      <section className="mx-auto grid max-w-5xl gap-12 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ContactForm />
        <aside className="space-y-8 text-sm leading-6 text-muted">
          <div>
            <h2 className="font-medium text-ink">Before you write</h2>
            <p className="mt-2">Many answers are in the <Link href="/faq" className="font-medium text-ink underline decoration-amber decoration-2 underline-offset-4">FAQ</Link>, and every page inside the app has a <span className="font-medium text-ink">?</span> button with step-by-step help for that screen.</p>
          </div>
          <div>
            <h2 className="font-medium text-ink">Account or quote problems</h2>
            <p className="mt-2">Tell us what you were doing and what you expected. The quote number (for example Q-2026-0001) helps us find it quickly. Never send your password.</p>
          </div>
          <div>
            <h2 className="font-medium text-ink">Privacy and data requests</h2>
            <p className="mt-2">To access, export or delete your data, choose &ldquo;A privacy or data request&rdquo; and write from the email address on your account. Details are in the <Link href="/privacy-policy" className="font-medium text-ink underline decoration-amber decoration-2 underline-offset-4">privacy policy</Link>.</p>
          </div>
        </aside>
      </section>
      </div>
    </>
  );
}
