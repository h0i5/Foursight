import type { Metadata, Viewport } from "next";
import { SearchHost } from "@/app/components/search/SearchHost";
import { TASA_Orbiter, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { HOLD_SCRIPT } from "@/app/lib/hold";

// TASA Orbiter for headings and numbers, Geist for text.
// display "optional": if a font isn't ready within about 100ms (first visit on a slow line) the
// page keeps the fallback for that load instead of swapping mid-read, which re-wraps text and
// moves things. The fonts are preloaded and cached, so later loads use them from the first frame.
const display = TASA_Orbiter({
  subsets: ["latin"],
  variable: "--font-display",
  display: "optional",
});

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "optional",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "optional",
});
import { Analytics } from "@vercel/analytics/react";
import { Umami } from "./components/analytics/Umami";
import { Toaster } from "@/app/components/ds/Toast";
import { ThemeProvider } from "./components/theme/ThemeProvider";
import Navbar from "./components/navbar/Navbar";
import Footer from "./components/Footer";
import TabBar from "./components/navbar/TabBar";
import { PwaSetup } from "./components/pwa/PwaSetup";
import { WebMcp } from "./components/agent/WebMcp";
import { AuthSync } from "./components/auth/AuthState";
import { AUTH_SCRIPT } from "./lib/auth-script";
import { AUTHOR_URL, DESCRIPTION, SITE_NAME, SITE_URL, TAGLINE, absolute } from "./lib/site";
import { HOME_CARD } from "./lib/seo";

// Search Console and Bing Webmaster verification codes, set in Vercel's environment settings.
const googleCode = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
const bingCode = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;
const verification: Metadata["verification"] = {
  ...(googleCode ? { google: googleCode } : {}),
  ...(bingCode ? { other: { "msvalidate.01": bingCode } } : {}),
};

// iPhone launch screens (public/splash), in the default dark theme. iOS picks the one whose
// screen size and pixel ratio match; others show a plain screen. CSS width, height, ratio.
const SPLASH: [number, number, number][] = [
  [440, 956, 3], [430, 932, 3], [428, 926, 3], [414, 896, 3], [402, 874, 3],
  [393, 852, 3], [390, 844, 3], [375, 812, 3], [414, 896, 2], [375, 667, 2],
];
const startupImage = SPLASH.map(([w, h, r]) => ({
  url: `/splash/iphone-${w}x${h}@${r}x.png`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
}));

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
  authors: [{ name: "h0i5", url: AUTHOR_URL }],
  creator: "h0i5",
  publisher: SITE_NAME,
  category: "finance",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_IN",
    title: DEFAULT_TITLE,
    description: DESCRIPTION,
    images: [{ url: HOME_CARD, width: 1200, height: 630, alt: DEFAULT_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DESCRIPTION,
    images: [{ url: HOME_CARD, width: 1200, height: 630, alt: DEFAULT_TITLE }],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  verification,
  // Installed on an iPhone or iPad: opens full screen with Foursight's name and launch screen.
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default", startupImage },
  other: {
    "apple-mobile-web-app-capable": "yes",
    // Where agents can search Foursight and read about it (Search for Agents).
    "agent:endpoint": absolute("/.well-known/search?q={query}"),
    "agent:method": "GET",
    "agent:instructions": "Search NSE stocks and indices by company name or symbol. Results are Markdown with links to each page and its Markdown version.",
    "agent:documentation": absolute("/llms.txt"),
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0b0d" },
  ],
};

export default function RootLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Sets <html data-auth> from the sign-in cookie before anything paints. */}
        <script dangerouslySetInnerHTML={{ __html: `${AUTH_SCRIPT};${HOLD_SCRIPT}` }} />
        {/* Everything agents can use here: MCP server, search, skill and docs. */}
        <link rel="ai-catalog" href="/.well-known/ai-catalog.json" type="application/json" />
        <link rel="api-catalog" href="/.well-known/api-catalog" />
      </head>
      <body className={`${display.variable} ${sans.variable} ${mono.variable} font-sans`}>
        <ThemeProvider>
          <div className="flex flex-col min-h-screen bg-background overflow-x-clip">
            <Navbar logStatus={true} />
            {/* At least a screen tall, so the footer starts below the first screen and pages that grow while loading never push it around. */}
            <main className="flex-grow min-h-[100svh]">
              {children}
            </main>
            <Footer />
            <TabBar />
            {modal}
            <SearchHost />
          </div>
          <AuthSync />
          <Toaster />
          <PwaSetup />
          <WebMcp />
          <Analytics />
          <Umami />
        </ThemeProvider>
      </body>
    </html>
  );
}
