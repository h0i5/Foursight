import type { Metadata, Viewport } from "next";
import { TASA_Orbiter, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// TASA Orbiter for headings and numbers, Geist for text.
const display = TASA_Orbiter({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});
import { Analytics } from "@vercel/analytics/react";
import { Toaster } from "sileo";
import { ThemeProvider } from "./components/theme/ThemeProvider";
import Navbar from "./components/navbar/Navbar";
import Footer from "./components/Footer";
import TabBar from "./components/navbar/TabBar";
import { AUTHOR_URL, DESCRIPTION, SITE_NAME, SITE_URL, TAGLINE } from "./lib/site";

// Search Console and Bing Webmaster verification codes, set in Vercel's environment settings.
const googleCode = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
const bingCode = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;
const verification: Metadata["verification"] = {
  ...(googleCode ? { google: googleCode } : {}),
  ...(bingCode ? { other: { "msvalidate.01": bingCode } } : {}),
};

const DEFAULT_TITLE = `${SITE_NAME}: ${TAGLINE}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    // Other pages read "Page name · Foursight", so the brand ends every title.
    template: `%s · ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: "Harsh Iyer", url: AUTHOR_URL }],
  creator: "Harsh Iyer",
  publisher: SITE_NAME,
  category: "finance",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    title: DEFAULT_TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  verification,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0b0d" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${display.variable} ${sans.variable} ${mono.variable} font-sans`}>
        <ThemeProvider>
          <div className="flex flex-col min-h-screen bg-background overflow-x-hidden">
            <Navbar logStatus={true} />
            <main className="flex-grow pb-24 md:pb-0">
              {children}
            </main>
            <div className="px-4 sm:px-6 lg:px-8 mt-16 pb-24 md:pb-0">
              <div className="max-w-7xl mx-auto">
                <Footer />
              </div>
            </div>
            <TabBar />
          </div>
          <Toaster
            position="bottom-right"
            options={{
              fill: "#0a0b0d",
              roundness: 16,
              styles: {
                title: "text-white!",
                description: "text-white/75!",
                badge: "bg-white/10! rounded-[16px]!",
                button: "bg-white/10! hover:bg-white/15! rounded-[16px]!",
              },
            }}
          />
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  );
}
