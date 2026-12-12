/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, User } from "lucide-react";
import { ThemeToggle } from "@/app/components/theme/ThemeToggle";
import { LinkButton } from "@/app/components/ds/Button";
import { useLoggedIn } from "@/app/hooks/useLoggedIn";
import { cn } from "@/app/lib/utils";
import { LogoMark } from "@/app/components/ds/Logo";
import { wrap } from "@/app/components/ds/Section";
import { haptic, hapticsEnabled, hapticsSupported, setHapticsEnabled } from "@/app/lib/haptics";

export const NAV = [
  { href: "/dashboard", label: "Home" },
  { href: "/stocks", label: "Explore" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/watchlist", label: "Watchlist" },
];

export function isActive(pathname: string, href: string) {
  if (href === "/stocks") return pathname === "/stocks" || pathname === "/topmovers";
  return pathname === href || pathname.startsWith(href + "/");
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("hit flex items-center gap-2.5 shrink-0", className)} aria-label="Foursight home">
      <LogoMark size={32} />
      {/* The wordmark gives way on the narrowest phones so the header never overflows. */}
      <span className="font-display text-[19px] font-semibold tracking-tight max-[379px]:sr-only">Foursight</span>
    </Link>
  );
}

/**
 * Opens search at /search. On laptops it looks like a field; on phones it's an icon. Either way
 * the search opens over the current page. ⌘K or Ctrl+K opens it from anywhere.
 */
function SearchButton() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && pathname !== "/search") {
        e.preventDefault();
        router.push("/search", { scroll: false });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname, router]);

  return (
    <>
      <Link
        href="/search"
        scroll={false}
        className="hidden md:flex items-center gap-2 h-10 w-56 lg:w-72 rounded-full bg-muted px-4 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <Search className="h-4 w-4 shrink-0" strokeWidth={2} />
        <span className="flex-1">Search stocks</span>
        <kbd className="hidden lg:inline text-[11px] font-medium">⌘K</kbd>
      </Link>
      <Link href="/search" scroll={false} aria-label="Search stocks" className="hit md:hidden h-10 w-10 grid place-items-center rounded-full hover:bg-muted">
        <Search className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </Link>
    </>
  );
}

function AccountMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  // Vibration on/off, shown only on phones that can vibrate. Read after mount, since the
  // server can't know the device or the saved choice.
  const [buzz, setBuzz] = useState<boolean | null>(null);
  useEffect(() => setBuzz(hapticsSupported() ? hapticsEnabled() : null), []);

  const item = "block w-full text-left px-4 py-2.5 text-[15px] text-foreground hover:bg-muted transition-colors";
  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account"
        className="hit h-9 w-9 grid place-items-center rounded-full bg-muted text-muted-foreground hover:text-foreground transition-colors"
      >
        <User className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 max-w-[calc(100vw-2rem)] py-2 rounded-2xl bg-popover shadow-[0_16px_48px_-12px_rgb(0_0_0/0.35)] ring-1 ring-border z-50 overflow-hidden"
        >
          <Link role="menuitem" href="/portfolio/orders" className={item}>
            Order history
          </Link>
          <Link role="menuitem" href="/topmovers" className={item}>
            Top movers
          </Link>
          {buzz != null && (
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={buzz}
              onClick={() => {
                setHapticsEnabled(!buzz);
                setBuzz(!buzz);
                if (!buzz) haptic("select");
              }}
              className={cn(item, "flex items-center justify-between")}
            >
              Vibration
              <span className="text-muted-foreground">{buzz ? "On" : "Off"}</span>
            </button>
          )}
          <div className="h-px bg-border my-2" />
          <Link role="menuitem" href="/logout" className={cn(item, "text-muted-foreground")}>
            Log out
          </Link>
        </div>
      )}
    </div>
  );
}

export default function Navbar(_props: { logStatus?: boolean }) {
  const pathname = usePathname();
  const loggedIn = useLoggedIn();
  // At the very top the bar sits on the page with no line; once the page scrolls under it, a hairline fades in.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header
      className={cn(
        "site-header sticky top-0 z-40 bg-background/85 backdrop-blur-xl border-b transition-colors duration-200",
        scrolled ? "border-border" : "border-transparent"
      )}
    >
      <div className={cn(wrap, "h-16 flex items-center gap-3 md:gap-10")}>
        <Logo />

        {/* Plain text links. The current page is in full colour; the rest are muted. */}
        {loggedIn && (
          <nav className="hidden md:flex items-center gap-8" aria-label="Main">
            {NAV.map((n) => {
              const on = isActive(pathname, n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  className={cn("hit text-[15px] font-medium transition-colors", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-1 md:gap-2 min-w-0">
          <SearchButton />
          <ThemeToggle />
          {loggedIn ? (
            <AccountMenu />
          ) : (
            <div className="flex items-center gap-1.5 ml-0.5 md:ml-1">
              {/* Phones have room for one button. Returning users need Sign in here;
                  new users meet Get started on the landing page and every stock page. */}
              <LinkButton href="/login" variant="ghost" size="sm" className="hit">
                Sign in
              </LinkButton>
              <LinkButton href="/signup" size="sm" className="hit hidden sm:inline-flex">
                Get started
              </LinkButton>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
