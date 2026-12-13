/* eslint-disable @next/next/no-img-element */
"use client";
import Link from "next/link";
import { openSearch, warmSearch } from "@/app/components/search/open";
import { SearchShortcut } from "@/app/components/ds/Kbd";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bot, Download, History, LogOut, Palette, Search, Settings, TrendingUp, User } from "lucide-react";
import { appNamed } from "@/app/lib/agent/apps";
import { AppMark } from "@/app/components/agents/AppTile";
import { ThemeSwitch, ThemeToggle } from "@/app/components/theme/ThemeToggle";
import { LinkButton, buttonClass } from "@/app/components/ds/Button";
import { HomeLink } from "@/app/components/ds/HomeLink";
import { usePending, waiting } from "@/app/lib/pending";
import { AuthSwitch, SignedIn } from "@/app/components/auth/AuthState";
import { cn } from "@/app/lib/utils";
import { LogoMark } from "@/app/components/ds/Logo";
import { wrap } from "@/app/components/ds/Section";
import { InstallSteps, useInstallMode } from "@/app/components/pwa/InstallPrompt";
import { promptInstall } from "@/app/components/pwa/install";
import { useProfile } from "@/app/lib/profile";
import { UserAvatar } from "@/app/components/ds/UserAvatar";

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
    <HomeLink className={cn("hit flex items-center gap-2.5 shrink-0", className)} aria-label="Foursight home">
      <LogoMark size={32} />
      {/* The wordmark gives way on the narrowest phones so the header never overflows. */}
      <span className="font-display text-[19px] font-semibold tracking-tight max-[379px]:sr-only">Foursight</span>
    </HomeLink>
  );
}

/**
 * Opens search over the current page, straight away in the browser. On laptops it looks
 * like a field; on phones it's an icon. ⌘K or Ctrl+K opens it from anywhere. The links
 * still point at /search, for a new tab or a middle click.
 */
function SearchButton() {
  const pathname = usePathname();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && pathname !== "/search") {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pathname]);

  const onClick = (e: React.MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || pathname === "/search") return;
    e.preventDefault();
    openSearch();
  };

  return (
    <>
      <Link
        href="/search"
        scroll={false}
        prefetch={false}
        onClick={onClick}
        onPointerEnter={warmSearch}
        onFocus={warmSearch}
        className="well hidden md:flex items-center gap-2 h-10 w-56 lg:w-72 rounded-full bg-muted pl-4 pr-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <Search className="h-4 w-4 shrink-0" strokeWidth={2} />
        <span className="flex-1">Search stocks</span>
        <SearchShortcut className="hidden lg:inline-flex" />
      </Link>
      <Link
        href="/search"
        scroll={false}
        prefetch={false}
        onClick={onClick}
        onPointerDown={warmSearch}
        aria-label="Search stocks"
        className="hit md:hidden h-10 w-10 grid place-items-center rounded-full hover:bg-muted"
      >
        <Search className="h-[18px] w-[18px]" strokeWidth={1.75} />
      </Link>
    </>
  );
}

// Mock-up switches (preview branches only).
const PREVIEW_INSTALL = false;
const INSTALL_ROW = "card" as "card" | "pill";

// The apps shown on the account menu's way in to /agents.
const AGENT_LOGOS = ["Claude", "ChatGPT", "Cursor"].map((n) => appNamed(n)!);

function AccountMenu() {
  const [open, setOpen] = useState(false);
  const profile = useProfile();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    // Any press outside the menu closes it, like an app's menu. pointerdown, not mousedown:
    // phones (iPhones above all) send no mouse events for a tap on plain page, so a mousedown
    // listener never heard those taps. Capture phase, so nothing on the page can swallow it.
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    // Escape closes it and puts focus back on the avatar button it came from.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  // Phones only: a way to install Foursight where this browser can (see useInstallMode).
  const installMode = useInstallMode() ?? (PREVIEW_INSTALL ? "ios" : null);
  const [steps, setSteps] = useState(false);
  const install = async () => {
    setOpen(false);
    if (installMode === "ios") setSteps(true);
    else await promptInstall();
  };
  // Orders waiting for the open, read the first time the menu opens, so Order history says
  // where they are.
  const [opened, setOpened] = useState(false);
  if (open && !opened) setOpened(true);
  const waitingCount = waiting(usePending(opened)).length;

  // Phones: each icon circle is as tall as two lines of text and sits 10px from its row's
  // top, bottom and left (36px circle, 56px row). Desktop is tighter, for a pointer: 32px
  // circle, 8px around it, 48px row, the height of the theme switch. Rows take the shared
  // rounded highlight (.row-hover) with a radius of the circle's radius plus that distance
  // (18 + 10 = 28, 16 + 8 = 24), so it curves around the circle evenly. The rows sit 6px
  // inside the menu, and the menu's radius is the row's plus those 6px (34, 30), so the
  // corners run parallel.
  const row = "group flex w-full items-center gap-3 md:gap-2.5 min-h-14 md:min-h-12 p-2.5 md:p-2 text-left text-foreground [--row-radius:28px] md:[--row-radius:24px]";
  const item = cn(row, "row-hover");
  const icon = (I: typeof History, tone = "bg-muted group-hover:bg-background") => (
    <span className={cn("h-9 w-9 md:h-8 md:w-8 shrink-0 grid place-items-center rounded-full transition-colors", tone)}>
      <I className="h-[18px] w-[18px] md:h-4 md:w-4" strokeWidth={1.75} />
    </span>
  );
  const text = (title: string, sub?: string) => (
    <span className="min-w-0">
      <span className="block text-sm leading-5 font-medium">{title}</span>
      {sub && <span className="block text-xs leading-4 text-muted-foreground">{sub}</span>}
    </span>
  );
  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account"
        className="hit h-9 w-9 grid place-items-center rounded-full bg-muted text-muted-foreground hover:text-foreground transition-colors"
      >
        {/* Same 36px circle in every state: empty while the page hydrates, then the
            person's picture, or the plain icon until their profile has loaded once. */}
        {profile === "pending" ? null : profile ? (
          <UserAvatar profile={profile} size={36} />
        ) : (
          <User className="h-[18px] w-[18px]" strokeWidth={1.75} />
        )}
      </button>
      <div
          role="menu"
          data-closed={open ? undefined : ""}
          aria-hidden={!open}
          className="menu-pop absolute right-0 mt-2 w-[272px] md:w-[256px] max-w-[calc(100vw-2rem)] p-1.5 rounded-[34px] md:rounded-[30px] bg-popover shadow-[0_16px_48px_-12px_rgb(0_0_0/0.35)] ring-1 ring-border z-50 overflow-hidden"
        >
          <Link role="menuitem" href="/settings" className={item}>
            {profile && profile !== "pending" ? (
              <UserAvatar profile={profile} size={36} className="md:!h-8 md:!w-8" />
            ) : (
              icon(Settings)
            )}
            {profile && profile !== "pending"
              ? text(profile.displayName, `@${profile.handle} · Settings`)
              : text("Settings")}
          </Link>
          {installMode && INSTALL_ROW === "card" && (
            // Looks like the app it installs: the app icon on a brand tint with an Install
            // pill, apart from the plain rows. Phones only. 6px inside the menu, so its
            // radius is the menu's less 6 (34 - 6 = 28).
            <button
              type="button"
              role="menuitem"
              onClick={install}
              className="md:hidden mt-1 flex w-full items-center gap-3 p-2.5 rounded-[28px] bg-brand/10 text-left transition-transform active:scale-[0.98]"
            >
              <LogoMark size={36} />
              <span className="min-w-0 flex-1 text-sm leading-5 font-semibold">Get the app</span>
              <span className={buttonClass("primary", "sm", "h-8 px-3.5 pointer-events-none")}>Install</span>
            </button>
          )}
          <div className="h-px -mx-1.5 my-1.5 md:my-1 bg-border" />
          <Link role="menuitem" href="/portfolio/orders" className={item}>
            {icon(History)}
            {text("Order history", waitingCount ? `${waitingCount} waiting for the open` : undefined)}
          </Link>
          <Link role="menuitem" href="/topmovers" className={item}>
            {icon(TrendingUp)}
            {text("Top movers")}
          </Link>
          <Link role="menuitem" href="/agents" className={item}>
            {icon(Bot)}
            <span className="flex-1 min-w-0">{text("Connect your AI")}</span>
            <span className="flex shrink-0 items-center -space-x-1.5 pr-1" aria-hidden>
              {AGENT_LOGOS.map((a) => (
                <span key={a.name} className="grid size-6 place-items-center rounded-full bg-popover ring-1 ring-border">
                  <AppMark app={a} size={12} />
                </span>
              ))}
            </span>
          </Link>
          <div className={row}>
            {icon(Palette, "bg-muted")}
            <span className="flex-1 min-w-0">{text("Theme")}</span>
            <ThemeSwitch />
          </div>
          {installMode && INSTALL_ROW === "pill" && (
            // A full-width brand pill, the one solid button in the menu. Phones only.
            <button type="button" role="menuitem" onClick={install} className={buttonClass("primary", "md", "md:hidden w-full my-1")}>
              <Download className="h-[18px] w-[18px]" strokeWidth={2} />
              Download app
            </button>
          )}
          <div className="h-px -mx-1.5 my-1.5 md:my-1 bg-border" />
          <Link role="menuitem" href="/logout" className={cn(item, "text-negative [--row-hl:rgb(var(--negative)/0.06)] [--row-press:rgb(var(--negative)/0.1)]")}>
            {icon(LogOut, "bg-negative/10")}
            {text("Log out")}
          </Link>
        </div>
      <InstallSteps open={steps} onClose={() => setSteps(false)} />
    </div>
  );
}

export default function Navbar(_props: { logStatus?: boolean }) {
  const pathname = usePathname();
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

        {/* Plain text links. The current page is in full colour; the rest are muted.
            Signed-in parts of the header are in the HTML for both states; see AuthState. */}
        <SignedIn>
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
        </SignedIn>

        <div className="ml-auto flex items-center gap-1 md:gap-2 min-w-0">
          <SearchButton />
          {/* Signed in, light and dark are in the account menu. */}
          <AuthSwitch
            signedIn={<AccountMenu />}
            signedOut={
            <>
            <ThemeToggle />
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
            </>
            }
          />
        </div>
      </div>
    </header>
  );
}
