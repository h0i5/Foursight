"use client";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { wrap } from "@/app/components/ds/Section";
import { DesktopFooter } from "./footer/DesktopFooter";
import { PhoneFooter } from "./footer/PhoneFooter";

/**
 * Every page's footer. Desktop: the name and three link columns, the past year of Nifty 50 as
 * closing bars, then the legal line. Phones: the full footer for visitors who aren't signed in; signed in, the tab bar is
 * the navigation and the same links live in Settings (app/settings/About.tsx).
 */
export default function Footer() {
  const pathname = usePathname();
  const landing = pathname === "/";
  return (
    <footer className={cn(wrap, "mt-16 md:mt-24 text-sm")}>
      <div className="hidden md:block">
        <DesktopFooter landing={landing} />
      </div>
      <div className="md:hidden">
        <PhoneFooter landing={landing} />
      </div>
    </footer>
  );
}
