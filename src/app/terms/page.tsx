import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_UPDATED, TRUST_PAGES } from "@/lib/trust";
import { JsonLd, breadcrumbSchema } from "@/components/Sections";
import { PageIntro, Prose } from "@/components/Prose";

const page = TRUST_PAGES.find((p) => p.slug === "terms")!;

export const metadata: Metadata = {
  title: "Terms of Service",
  description: page.description,
  alternates: { canonical: "/terms" },
  openGraph: { title: "Terms of Service | Quoteasily", description: page.description, url: "/terms" },
};

export default function Terms() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([["Terms of Service", "/terms"]])} />
      <PageIntro kicker={`Last updated ${LEGAL_UPDATED}`} title="Terms of service">
        The rules for using the Quoteasily website and app. By creating an account or using the service, you agree to them.
      </PageIntro>
      <Prose>
        <h2>The service</h2>
        <p>Quoteasily is online software for electrical contractors to estimate, build, send and track quotes, collect customer approvals and signatures, create invoices and record payments. It is provided at quoteasily.com and app.quoteasily.com (the &ldquo;service&rdquo;). &ldquo;We&rdquo; and &ldquo;us&rdquo; mean Quoteasily.</p>

        <h2>Your account</h2>
        <ul>
          <li>You must be at least 18 and able to enter a binding agreement. If you sign up for a business, you confirm you can act for it.</li>
          <li>Give accurate information and keep your password secure. You are responsible for everything done through your account, including by team members you invite.</li>
          <li>Tell us promptly if you think your account has been accessed without your permission.</li>
        </ul>

        <h2>Your content and your customers</h2>
        <p>You own what you put into Quoteasily: your prices, customers, quotes, invoices, notes, logos and photos (&ldquo;your content&rdquo;). You give us permission to store, process and display it only as needed to run the service for you, including showing a quote to the customer you send it to.</p>
        <p>You are responsible for your content. In particular you confirm that you have the right to use your customers&rsquo; details, that you will contact them lawfully, and that you will tell them how you use their information. Quoteasily is not a party to any agreement between you and your customers.</p>

        <h2>Quotes, signatures and prices</h2>
        <ul>
          <li>Quoteasily is a tool. You are solely responsible for the accuracy of your prices, quantities, taxes and terms, and for meeting licensing, insurance and consumer rules where you work.</li>
          <li>The starter price books, assemblies, templates and terms we provide are examples to edit. They are not advice. Have your terms reviewed for your business and location.</li>
          <li>When a customer signs a quote, we keep a record of their name, signature, time, IP address and browser. Whether an electronic signature is legally binding depends on the law where you work and the type of job. We do not promise that any quote or signature will be enforceable.</li>
          <li>Quoteasily does not take payments. Any payments you record are your own records of money you received directly from your customers.</li>
          <li>Nothing in the service is legal, tax, accounting or engineering advice.</li>
        </ul>

        <h2>Acceptable use</h2>
        <p>Do not use the service to:</p>
        <ul>
          <li>break the law or infringe anyone&rsquo;s rights, or send quotes or messages that are misleading, fraudulent or unwanted;</li>
          <li>upload malware, or try to probe, disrupt or gain unauthorised access to the service or other people&rsquo;s data;</li>
          <li>scrape or copy the service at scale, or resell or sublicense it without our written permission;</li>
          <li>store content that is unlawful, or that you do not have the right to use.</li>
        </ul>
        <p>We may suspend or remove accounts or content that break these rules, and we will try to tell you why when we can.</p>

        <h2>Plans and fees</h2>
        <p>The Free plan costs nothing and has the limits shown on the pricing page. Pro and Team are monthly subscriptions, charged in advance, that renew automatically until you cancel. Dodo Payments sells and bills paid plans as merchant of record, so its terms also apply to your payment, and taxes may be added at checkout. You can change plans or cancel at any time from Settings, Billing in the app; after you cancel, your plan stays active until the end of the period you paid for and then moves to Free. Your quotes and data stay in your account when you move to Free. We will tell you in advance before we change the price of a plan you are on.</p>

        <h2>Availability and changes to the service</h2>
        <p>We work to keep Quoteasily available, but we do not promise it will always be uninterrupted or error-free. We may change, add or remove features. Please keep your own copies of anything important, which you can do with the export features in the app.</p>

        <h2>Ending your account</h2>
        <p>You can stop using Quoteasily at any time. To delete your account and data, use the <Link href="/contact">contact form</Link> from the email address on your account. We may suspend or end your access if you break these terms or if we are required to by law. Sections that by their nature should continue after your account ends, such as the limits on liability, will continue.</p>

        <h2>Disclaimers and limits on liability</h2>
        <p>The service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind, to the extent the law allows. To the extent the law allows, we are not liable for indirect or consequential losses, lost profits, lost jobs or lost data, or for losses caused by the prices, terms or content you put into your quotes. Our total liability for any claim relating to the service is limited to the greater of the amount you paid us in the 12 months before the claim and 100 US dollars. Nothing in these terms limits liability that cannot be limited by law.</p>

        <h2>Privacy</h2>
        <p>How we handle personal data is explained in our <Link href="/privacy-policy">privacy policy</Link>.</p>

        <h2>Changes to these terms</h2>
        <p>We may update these terms. If a change is significant, we will tell you by email or in the app before it takes effect. Continuing to use the service after the change means you accept the updated terms.</p>

        <h2>Contact</h2>
        <p>Questions about these terms? Use the <Link href="/contact">contact form</Link>.</p>
      </Prose>
    </>
  );
}
