import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "Foursight",
  description: "Practice trading Indian stocks with live NSE prices and ₹2.5L of virtual money.",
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
