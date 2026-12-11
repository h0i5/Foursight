"use client";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { LogoMark } from "@/app/components/ds/Logo";
import { wrap } from "@/app/components/ds/Section";
import { useTabBar } from "@/app/components/navbar/TabBar";

const link = "hover:text-foreground transition-colors";

/** The licence for TradingView's chart library asks for this credit with a link. */
function ChartsCredit() {
  return (
    <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className={link}>
      Charts by TradingView
    </a>
  );
}

export default function Footer() {
  // The landing page has no divider lines; app pages keep theirs.
  const landing = usePathname() === "/";
  // On phones, signed-in pages work like an app: the tab bar is the bottom of the screen,
  // so the footer shrinks to one quiet line instead of a block stacked on top of it.
  const app = useTabBar();
  const year = new Date().getFullYear();

  return (
    <footer className={cn(wrap, "mt-16 text-sm text-muted-foreground", app && "mt-10 md:mt-16")}>
      <div
        className={cn(
          "py-8 flex flex-col md:flex-row md:items-center justify-between gap-4",
          !landing && "border-t border-border",
          app && "hidden md:flex"
        )}
      >
        <div className="flex items-center gap-2.5">
          <LogoMark size={24} />
          <span>Foursight · paper trading on live NSE prices</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <ChartsCredit />
          <a href="https://harshiyer.in" target="_blank" rel="noopener noreferrer" className={link}>
            Made by h0i5
          </a>
          <a href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" className={link}>
            GitHub
          </a>
          <span>© {year}</span>
        </div>
      </div>
      {app && (
        <p className="md:hidden pb-6 text-center text-xs">
          <ChartsCredit /> · © {year} Foursight
        </p>
      )}
    </footer>
  );
}
