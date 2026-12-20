import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";

const sans = Instrument_Sans({ variable: "--font-sans", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono-face", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://app.quoteasily.com"),
  title: { default: "Quoteasily for Electricians", template: "%s · Quoteasily for Electricians" },
  description: "Electrical quoting and estimating software: count devices, add wire and materials, send a quote, get it signed.",
  robots: { index: false, follow: false },
  applicationName: "Quoteasily",
  openGraph: { images: [{ url: "/assets/og.jpg", width: 1200, height: 675 }] },
  twitter: { card: "summary_large_image", images: ["/assets/og.jpg"] },
};

export const viewport: Viewport = { themeColor: "#0f1729", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        {/* Light by default; apply a saved dark choice before paint (ThemeToggle writes it) */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}" }} />
        <Providers>{children}</Providers>
        {/* Never id="clarity": an element id becomes window.clarity and breaks the tag */}
        <Script id="ms-clarity-tag" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","zr8ga3cp2o");`}
        </Script>
      </body>
    </html>
  );
}
