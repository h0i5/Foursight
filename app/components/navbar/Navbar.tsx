/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, LogOut, ChevronDown, Clock3, Flame } from "lucide-react";
import { ThemeToggle } from "@/app/components/theme/ThemeToggle";
import { LinkButton } from "@/app/components/ds/Button";
import { useLoggedIn } from "@/app/hooks/useLoggedIn";
import { cn } from "@/app/lib/utils";
import { LogoMark } from "@/app/components/ds/Logo";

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

function SearchBox({ className, autoFocus, onDone }: { className?: string; autoFocus?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (!q.trim()) return;
        router.push(`/stocks?search=${encodeURIComponent(q.trim())}`);
        ref.current?.blur();
        onDone?.();
      }}
      className={cn(
        "group flex items-center gap-2 h-10 rounded-full bg-muted px-4 focus-within:bg-background focus-within:ring-2 focus-within:ring-brand/40 transition",
        className
      )}
    >
      <Search className="h-4 w-4 text-muted-foreground shrink-0" strokeWidth={2} />
      <input
        ref={ref}
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search stocks"
        aria-label="Search stocks"
        className="flex-1 min-w-0 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
      />
      <kbd className="hidden lg:inline text-[11px] font-medium text-muted-foreground">⌘K</kbd>
    </form>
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

  const item = "flex items-center gap-3 h-11 px-4 rounded-full text-sm font-medium hover:bg-muted transition-colors";
  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="hit flex items-center gap-1 h-10 pl-1 pr-2.5 rounded-full hover:bg-muted transition-colors"
      >
        <span className="h-8 w-8 rounded-full bg-brand/15 text-brand grid place-items-center">
          <span className="font-display text-sm font-semibold">₹</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] p-2 rounded-[24px] bg-popover shadow-[0_16px_48px_-12px_rgb(0_0_0/0.35)] ring-1 ring-border z-50"
        >
          <Link role="menuitem" href="/portfolio/orders" className={item}>
            <Clock3 className="h-4 w-4 text-muted-foreground" /> Order history
          </Link>
          <Link role="menuitem" href="/topmovers" className={item}>
            <Flame className="h-4 w-4 text-muted-foreground" /> Top movers
          </Link>
          <div className="h-px bg-border my-1.5 mx-3" />
          <Link role="menuitem" href="/logout" className={cn(item, "text-negative")}>
            <LogOut className="h-4 w-4" /> Log out
          </Link>
        </div>
      )}
    </div>
  );
}

export default function Navbar(_props: { logStatus?: boolean }) {
  const pathname = usePathname();
  const loggedIn = useLoggedIn();
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => setSearchOpen(false), [pathname]);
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
        "sticky top-0 z-40 bg-background/85 backdrop-blur-xl border-b transition-colors duration-200",
        scrolled || searchOpen ? "border-border" : "border-transparent"
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-3 md:gap-6">
        <Logo />

        {loggedIn && (
          <nav className="hidden md:flex items-center gap-1" aria-label="Main">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={isActive(pathname, n.href) ? "page" : undefined}
                className={cn(
                  "h-9 px-4 rounded-full text-sm font-semibold grid place-items-center transition-colors",
                  isActive(pathname, n.href) ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-1 md:gap-1.5 min-w-0">
          <SearchBox className="hidden md:flex w-64 lg:w-80" />
          <button
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search"
            className="hit md:hidden h-10 w-10 grid place-items-center rounded-full hover:bg-muted"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>
          <ThemeToggle />
          {loggedIn ? (
            <AccountMenu />
          ) : (
            <div className="flex items-center gap-1.5 ml-0.5 md:ml-1">
              {/* Phones have room for one button. Returning users need Sign in here;
                  new users meet Get started on the landing page and every stock page. */}
              <LinkButton href="/login" variant="ghost" size="sm">
                Sign in
              </LinkButton>
              <LinkButton href="/signup" size="sm" className="hidden sm:inline-flex">
                Get started
              </LinkButton>
            </div>
          )}
        </div>
      </div>
      {searchOpen && (
        <div className="md:hidden px-4 pb-3">
          <SearchBox autoFocus onDone={() => setSearchOpen(false)} />
        </div>
      )}
    </header>
  );
}
