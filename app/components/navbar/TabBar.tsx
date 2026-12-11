"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Compass, PieChart, Star } from "lucide-react";
import { NAV, isActive } from "./Navbar";
import { useLoggedIn } from "@/app/hooks/useLoggedIn";
import { cn } from "@/app/lib/utils";

const ICONS = { "/dashboard": Home, "/stocks": Compass, "/portfolio": PieChart, "/watchlist": Star } as const;
const HIDE_ON = ["/", "/login", "/signup", "/logout"];

/** Whether this page shows the phone tab bar: signed in, and not on the landing or sign-in pages. */
export function useTabBar() {
  const pathname = usePathname();
  const loggedIn = useLoggedIn();
  return loggedIn && !HIDE_ON.includes(pathname);
}

/** Phone navigation: four tabs pinned to the bottom of the screen. */
export default function TabBar() {
  const pathname = usePathname();
  if (!useTabBar()) return null;

  return (
    <>
    {/* Holds space at the end of the page so the fixed bar never covers the footer. */}
    <div aria-hidden className="md:hidden h-[calc(4rem+env(safe-area-inset-bottom))]" />
    <nav
      aria-label="Main"
      className="tab-bar md:hidden fixed bottom-0 inset-x-0 z-40 bg-background/90 backdrop-blur-xl border-t border-border pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-4 h-16">
        {NAV.map((n) => {
          const Icon = ICONS[n.href as keyof typeof ICONS];
          const on = isActive(pathname, n.href);
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "h-full flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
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
    </>
  );
}
