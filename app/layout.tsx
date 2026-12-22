import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { Analytics } from "@/components/analytics";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://repassconnect.com";

const TITLE = "Digital loyalty and punch cards for small businesses | Repass Connect";
const DESCRIPTION =
  "Build loyal customers with a digital punch card in Apple Wallet and Google Wallet. Square, Clover, and Stripe sales add the stamps. $24.99 a month, first month free.";

export const metadata: Metadata = {
  // Required for Next.js to resolve the relative URLs below into absolute
  // ones. Without it, Open Graph and canonical tags silently emit relative
  // paths, which crawlers and link previews ignore.
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    // Subpages set their own short title; this keeps the brand on the end of
    // it without every page repeating the full sentence above.
    template: "%s | Repass Connect",
  },
  description: DESCRIPTION,
  applicationName: "Repass Connect",
  keywords: [
    "customer loyalty program for small business",
    "digital punch card",
    "digital loyalty card",
    "punch card app",
    "Apple Wallet loyalty card",
    "Google Wallet loyalty card",
    "coffee shop loyalty program",
    "rewards program for small business",
    "Square loyalty integration",
    "Clover loyalty integration",
    "loyalty program College Station TX",
    "loyalty program Bryan TX",
  ],
  authors: [{ name: "CV Management Solutions, LLC" }],
  creator: "CV Management Solutions, LLC",
  publisher: "CV Management Solutions, LLC",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Repass Connect",
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  // Set GOOGLE_SITE_VERIFICATION once Search Console gives you a token, and
  // the meta tag appears without a code change.
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={poppins.variable}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
