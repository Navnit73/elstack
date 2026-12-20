// Trust and legal pages (about, contact, FAQ, privacy, terms). They don't target keywords, so they sit
// outside the 40-page SEO cap that applies to PAGES in pages.ts. One list feeds the footer, sitemap,
// llms.txt and the proxy allow-list, so a page can't be added in one place and forgotten in another.
export const TRUST_PAGES = [
  { slug: "about", nav: "About", description: "What Quoteasily is, who it's for, what it does and what it doesn't. Electrical quoting software for electricians." },
  { slug: "contact", nav: "Contact", description: "Questions, support or feedback? Send us a message and we'll reply by email." },
  { slug: "faq", nav: "FAQ", description: "Answers about electrical quoting, takeoff, bid summaries, e-signatures, invoices, receivables and your data." },
  { slug: "privacy-policy", nav: "Privacy Policy", description: "What personal data Quoteasily collects, why, who it is shared with, and the choices you have." },
  { slug: "terms", nav: "Terms of Service", description: "The terms for using the Quoteasily website and app." },
] as const;

export const LEGAL_UPDATED = "December 11, 2026";

export const CONTACT_TOPICS = [
  ["question", "A question about Quoteasily"],
  ["support", "Help with my account or a quote"],
  ["feedback", "Feedback or a feature idea"],
  ["privacy", "A privacy or data request"],
  ["other", "Something else"],
] as const;
