"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { LogoMark } from "@/app/components/ds/Logo";
import { wrap } from "@/app/components/ds/Section";

const link = "hover:text-foreground transition-colors";

function Me() {
  return (
    <a href="https://harshiyer.in" target="_blank" rel="noopener noreferrer" className={link}>
      h0i5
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
          <span>Built by <Me /></span>
          {/* The chart library's licence asks for a reachable credit; it lives on /credits. */}
          <Link href="/agents" className={link}>
            For agents
          </Link>
          <Link href="/leaderboard" className={link}>
            Leaderboard
          </Link>
          <Link href="/credits" className={link}>
            Credits
          </Link>
          <a href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" className={link}>
            GitHub
          </a>
          <span>© {year}</span>
        </div>
      </div>
      {/* One line on phones; with very large text it breaks between the two halves. */}
      <p className="md:hidden pt-4 pb-6 text-center text-xs">
        <span className="whitespace-nowrap">© {year} Foursight ·</span>{" "}
        <span className="whitespace-nowrap">
          Built by <Me />
        </span>
      </p>
    </footer>
  );
}
