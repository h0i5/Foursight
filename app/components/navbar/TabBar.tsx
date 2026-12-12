"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Compass, PieChart, Star } from "lucide-react";
import { NAV, isActive } from "./Navbar";
import { SignedIn } from "@/app/components/auth/AuthState";
import { cn } from "@/app/lib/utils";
import { SLIDE } from "@/app/components/ds/Segmented";
import { haptic } from "@/app/lib/haptics";

const ICONS = { "/dashboard": Home, "/stocks": Compass, "/portfolio": PieChart, "/watchlist": Star } as const;
const HIDE_ON = ["/", "/login", "/signup", "/logout"];

/** Whether this page shows the phone tab bar when signed in: not on the landing or sign-in pages. */
export function useTabBar() {
  return !HIDE_ON.includes(usePathname());
}

/** Phone navigation: four tabs pinned to the bottom of the screen. */
export default function TabBar() {
  const pathname = usePathname();
  const show = useTabBar();
  // The pill appears in place on first paint, then slides when the page changes.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!show) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [show]);
  if (!show) return null;
  const index = NAV.findIndex((n) => isActive(pathname, n.href));

  // In the HTML from the start for signed-in visitors (see AuthState), so it never pops in.
  return (
    <SignedIn>
    {/* Holds space at the end of the page so the fixed bar never covers the footer. */}
    <div aria-hidden className="tab-bar-space md:hidden h-[calc(4rem+env(safe-area-inset-bottom))]" />
    <nav
      aria-label="Main"
      className="tab-bar md:hidden fixed bottom-0 inset-x-0 z-40 bg-background/90 backdrop-blur-xl border-t border-border pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="relative grid grid-cols-4 h-16">
        {index >= 0 && (
          <li
            aria-hidden
            className="absolute top-[7px] left-0 w-1/4 flex justify-center pointer-events-none"
            style={{ transform: `translateX(${index * 100}%)`, transition: ready ? `transform ${SLIDE}` : "none" }}
          >
            <span className="h-8 w-14 rounded-full bg-brand/10" />
          </li>
        )}
        {NAV.map((n) => {
          const Icon = ICONS[n.href as keyof typeof ICONS];
          const on = isActive(pathname, n.href);
          return (
            <li key={n.href} className="relative">
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                style={{ transition: `color ${SLIDE}` }}
                onClick={() => {
                  if (!on) haptic("select");
                }}
                className={cn(
                  "h-full flex flex-col items-center justify-center gap-1 text-[11px] font-semibold",
                  on ? "text-brand" : "text-muted-foreground"
                )}
              >
                <Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.25 : 1.75} />
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
    </SignedIn>
  );
}
