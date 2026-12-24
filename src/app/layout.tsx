import type { Metadata } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ToastProvider } from "@/components/toast";
import { PreviewBanner } from "@/components/guards";
import { TwoStepGate } from "@/components/two-step";
import { Scene } from "@/components/scene";
import { BOOT_SCRIPT } from "@/lib/look";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { SmoothPointer } from "@/components/smooth-pointer";
import { Reveal, ScrollState } from "@/components/reveal";
import { VisitorStats } from "@/components/visitor-stats";
import { SITE_URL, hasContent, jsonLd } from "@/lib/server/public-data";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
/** Mylance's brand font, used for the "mylance" wordmark as in the logo. */
const brand = Outfit({ variable: "--font-brand", subsets: ["latin"] });

const DESCRIPTION =
  "Mylance connects businesses worldwide with skilled freelancers from India: developers, designers, writers and marketers. Clear prices, secure orders, transparent fees.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Mylance — Hire skilled freelancers from India | Connect, grow, succeed", template: "%s | Mylance" },
  description: DESCRIPTION,
  applicationName: "Mylance",
  keywords: ["freelance marketplace", "hire freelancers", "Indian freelancers", "hire developers India", "freelance designers", "outsourcing", "remote talent", "Mylance"],
  openGraph: { type: "website", siteName: "Mylance", url: "/", title: "Mylance — Hire skilled freelancers from India", description: DESCRIPTION, locale: "en_US" },
  twitter: { card: "summary_large_image", title: "Mylance — Hire skilled freelancers from India", description: DESCRIPTION },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : undefined,
  category: "business",
};

const ORGANIZATION = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "Mylance", url: SITE_URL, logo: `${SITE_URL}/logo.png`, slogan: "Connect, grow, succeed" },
    {
      "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Mylance", url: SITE_URL, publisher: { "@id": `${SITE_URL}/#org` },
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/explore?q={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const has = await hasContent();
  return (
    <html lang="en" suppressHydrationWarning data-theme="mylance" data-mode="light" className={`${geistSans.variable} ${geistMono.variable} ${brand.variable} h-full antialiased`}>
      <head>
        {/* Applies the visitor's saved theme before the first paint (see lib/look.ts). */}
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ORGANIZATION) }} />
        <Scene />
        <ToastProvider>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:text-white focus:px-3 focus:py-2">Skip to content</a>
          <SiteHeader has={has} />
          <PreviewBanner />
          <main id="main" className="flex-1">{children}</main>
          <SiteFooter has={has} />
          <MobileTabBar has={has} />
          <SmoothPointer />
          <Reveal />
          <ScrollState />
          <TwoStepGate />
          <VisitorStats />
        </ToastProvider>
      </body>
    </html>
  );
}
