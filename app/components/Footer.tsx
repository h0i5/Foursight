/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/app/lib/utils";
import { LogoMark } from "@/app/components/ds/Logo";

export default function Footer() {
  // The landing page has no divider lines; app pages keep theirs.
  const landing = usePathname() === "/";
  return (
    <footer className={cn(!landing && "border-t border-border", "py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground")}>
      <div className="flex items-center gap-2.5">
        <LogoMark size={24} />
        <span>Foursight · paper trading on live NSE prices</span>
      </div>
      <div className="flex items-center gap-5">
        <Link href="https://harshiyer.in" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
          Made by h0i5
        </Link>
        <Link href="https://github.com/h0i5/foursight" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
          GitHub
        </Link>
        <span>© {new Date().getFullYear()}</span>
      </div>
    </footer>
  );
}
