import type { Metadata } from "next";
import { Fraunces, Nunito } from "next/font/google";
import { Suspense } from "react";
import { PreviewBanner } from "@/components/preview-banner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { siteUrl } from "@/lib/pricing";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fraunces",
});

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
  variable: "--font-nunito",
});

const site = siteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "The Lazy Man's Guide to Volume Photography",
    template: "%s · The Lazy Man's Guide",
  },
  description:
    "Work smarter. Automate the repetitive stuff. Make photo day boring. A course and browser tool from Sean at Photo Dad Sports Photography.",
  openGraph: {
    title: "The Lazy Man's Guide to Volume Photography",
    description: "Put your feet up. Photo day's got this.",
    url: site,
    siteName: "The Lazy Man's Guide",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${nunito.variable} h-full`}>
      <body className="flex min-h-full flex-col antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Suspense fallback={null}>
          <PreviewBanner />
        </Suspense>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
