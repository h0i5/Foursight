"use client";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { LogoMark } from "@/app/components/ds/Logo";
import { wrap } from "@/app/components/ds/Section";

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
  const year = new Date().getFullYear();

  // On phones the footer is one short centred line, signed in or not, so it never stacks
  // or wraps above the tab bar or the Buy/Sell bar. Larger screens get the full footer.
  return (
    <footer className={cn(wrap, "mt-10 md:mt-16 text-sm text-muted-foreground")}>
      <div
        className={cn(
          "py-8 flex flex-col md:flex-row md:items-center justify-between gap-4",
          !landing && "border-t border-border",
          "hidden md:flex"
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
      <p className="md:hidden pt-4 pb-6 text-center text-xs whitespace-nowrap overflow-hidden text-ellipsis">
        © {year} Foursight · <ChartsCredit />
      </p>
    </footer>
  );
}
