import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL_UPDATED, TRUST_PAGES } from "@/lib/trust";
import { JsonLd, breadcrumbSchema } from "@/components/Sections";
import { PageIntro, Prose } from "@/components/Prose";

const page = TRUST_PAGES.find((p) => p.slug === "privacy-policy")!;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: page.description,
  alternates: { canonical: "/privacy-policy" },
  openGraph: { title: "Privacy Policy | Quoteasily", description: page.description, url: "/privacy-policy" },
};

// Describes what the code does today. When you add a provider, cookie or data field, update this page and LEGAL_UPDATED.
export default function PrivacyPolicy() {
  return (
    <>
      <JsonLd data={breadcrumbSchema([["Privacy Policy", "/privacy-policy"]])} />
      <PageIntro kicker={`Last updated ${LEGAL_UPDATED}`} title="Privacy policy">
        What Quoteasily collects, why we collect it, who we share it with, and the choices you have.
      </PageIntro>
      <Prose>
        <h2>Who this covers</h2>
        <p>This policy applies to the Quoteasily website at quoteasily.com and the Quoteasily app at app.quoteasily.com. It covers three groups of people: visitors to the website, people who have an account (&ldquo;users&rdquo;), and the customers of our users who receive a quote or invoice made with Quoteasily.</p>
        <p>We keep this policy short and specific on purpose. If something here is unclear, <Link href="/contact">ask us</Link>.</p>

        <h2>What we collect</h2>
        <h3>When you visit the website or use the contact form</h3>
        <ul>
          <li>The name, email address and message you type into the <Link href="/contact">contact form</Link>, and the topic you choose.</li>
          <li>Usage data collected by Microsoft Clarity, described under &ldquo;Analytics and cookies&rdquo; below.</li>
        </ul>
        <h3>When you create and use an account</h3>
        <ul>
          <li><strong>Account details:</strong> your name and email address, and either a password or your Google sign-in. Passwords are stored only as one-way hashes, never in readable form. If you sign in with Google we receive your name, email address, profile picture and Google account ID.</li>
          <li><strong>Business details:</strong> your business name, trade, logo, address, tax and quote settings, and your team members and their roles.</li>
          <li><strong>What you put into the app:</strong> your price book, customers (names, emails, phone numbers, addresses), quotes, invoices, notes, photos and recorded payments.</li>
          <li><strong>Billing details:</strong> if you choose a paid plan, your plan, its status and renewal date, and the customer and subscription IDs Dodo Payments gives us. Your card or bank details go to Dodo Payments, not to us.</li>
          <li><strong>Activity records:</strong> events such as a quote being created, sent, viewed or accepted, so you can see what happened and when.</li>
        </ul>
        <h3>When a customer opens or signs a quote</h3>
        <ul>
          <li>That the quote link was opened, and when.</li>
          <li>If the customer accepts or declines: the name they enter, their decision, their drawn signature, the time, and their IP address and browser type, kept as a record of the approval.</li>
          <li>Customers do not need an account.</li>
        </ul>

        <h2>Your customers&rsquo; information</h2>
        <p>When you add your customers to Quoteasily, you decide what is collected and why. We process that information on your behalf, only to provide the service to you. You are responsible for having a lawful reason to hold it and for telling your customers how you use it. Customers who want to see, correct or delete their details should contact the business that sent them the quote. If you reach us instead, we will pass your request on.</p>

        <h2>How we use information</h2>
        <ul>
          <li>To provide the app: build, send, sign and track quotes and invoices, and keep your data available to you and your team.</li>
          <li>To send the emails you ask for, such as quotes, follow-up reminders and signed copies, and the account emails you need, such as invitations.</li>
          <li>To reply to messages sent through the contact form.</li>
          <li>To keep the service secure, prevent abuse and fix problems. For example, we limit how often forms can be submitted from one IP address.</li>
          <li>To understand how the website and app are used, so we can improve them.</li>
        </ul>
        <p>Where the law requires a legal basis (for example in the EU and UK), we rely on: performing our contract with you, our legitimate interests in running and securing a useful service, legal obligations, and your consent where we ask for it.</p>
        <p>We do not sell personal data, and we do not show advertising.</p>

        <h2>Who we share it with</h2>
        <p>We use a small number of providers to run Quoteasily. They process data only to provide their service to us.</p>
        <ul>
          <li><strong>MongoDB Atlas:</strong> hosts the database that stores app data.</li>
          <li><strong>Dodo Payments:</strong> sells and bills paid plans as merchant of record. It receives your name, email address, billing address and payment details when you check out, and processes them under its own privacy policy.</li>
          <li><strong>Resend:</strong> delivers the emails the app and the contact form send.</li>
          <li><strong>Cloudflare:</strong> DNS, content delivery and security in front of our sites. Traffic to our sites passes through Cloudflare.</li>
          <li><strong>A virtual private server provider:</strong> hosts the website and app servers.</li>
          <li><strong>Microsoft Clarity:</strong> website and app analytics, described below.</li>
          <li><strong>Google:</strong> only if you choose to sign in with Google.</li>
        </ul>
        <p>We may also disclose information when the law requires it, or to protect the rights and safety of our users and the public. If Quoteasily is ever sold or merged, personal data may transfer to the new owner under the same commitments.</p>
        <p>Our providers may process data in the United States and other countries. Where required, transfers are covered by safeguards such as the standard contractual clauses those providers offer.</p>

        <h2>Analytics and cookies</h2>
        <p>We use Microsoft Clarity on the website and in the app, including on the quote page your customer sees. Clarity records how pages are used, such as clicks, scrolling and mouse movement, along with device, browser and approximate location, and can create session recordings that may capture what is shown on the page. It sets cookies in your browser (for example <code>_clck</code> and <code>_clsk</code>). Microsoft processes this data under its own privacy statement. You can block these cookies in your browser settings or with a content blocker.</p>
        <p>The app also uses a few cookies and browser storage that it needs to work:</p>
        <ul>
          <li>a sign-in session cookie that keeps you logged in, plus short-lived security cookies used during sign-in;</li>
          <li>a cookie that remembers which of your businesses you have selected;</li>
          <li>a cookie that remembers when you hide the Getting started checklist, and your light or dark theme choice.</li>
        </ul>

        <h2>How long we keep it</h2>
        <p>We keep your account data while your account is open. If you ask us to delete your account, we will delete your data, except what we must keep to meet legal obligations or resolve disputes. Copies may remain in backups for a limited time. Messages sent through the contact form are kept for as long as we need to answer them and keep a record of the conversation.</p>

        <h2>Security</h2>
        <p>Traffic to our sites is encrypted with HTTPS, passwords are hashed, and each business&rsquo;s data is kept separate from every other business. Access to our servers and database is restricted. No online service can promise perfect security, so please use a strong, unique password.</p>

        <h2>Your choices and rights</h2>
        <p>You can export your price book and customers as CSV and your quotes as PDF from within the app. Depending on where you live (for example the EU, the UK or California), you may also have the right to access the personal data we hold about you, correct it, delete it, restrict or object to how we use it, and receive a portable copy. To use any of these rights, write to us through the <Link href="/contact">contact form</Link>, choose &ldquo;A privacy or data request&rdquo;, and send it from the email address on your account so we can verify it is you. If you are not happy with our response, you can complain to your local data protection authority.</p>

        <h2>Children</h2>
        <p>Quoteasily is a business tool and is not intended for anyone under 18. We do not knowingly collect personal data from children.</p>

        <h2>Changes to this policy</h2>
        <p>If we change how we handle personal data, we will update this page and the date at the top. For significant changes affecting account holders, we will also tell you by email or in the app.</p>

        <h2>Contact</h2>
        <p>For any privacy question or request, use the <Link href="/contact">contact form</Link>. Our terms of use are on the <Link href="/terms">terms page</Link>.</p>
      </Prose>
    </>
  );
}
