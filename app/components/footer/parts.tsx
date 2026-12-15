"use client";
import Link from "next/link";
import { LogoMark } from "@/app/components/ds/Logo";
import { HomeLink } from "@/app/components/ds/HomeLink";
import { useMarketStatus } from "@/app/hooks/useMarketStatus";
import { cn } from "@/app/lib/utils";
import { ME, type FooterLink } from "./links";
import { Tooltip } from "@/app/components/ds/Tooltip";

export const linkClass = "text-muted-foreground hover:text-foreground transition-colors";

/** A footer link: Next's Link inside the site, a plain new-tab link for files and other sites. */
export function FLink({ link, className }: { link: FooterLink; className?: string }) {
  if (link.external) {
    const offsite = link.href.startsWith("http");
    return (
      <a href={link.href} className={cn(linkClass, className)} {...(offsite ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {link.label}
      </a>
    );
  }
  return (
    <Link href={link.href} className={cn(linkClass, className)}>
      {link.label}
    </Link>
  );
}

export function Brand({ size = 28 }: { size?: number }) {
  return (
    <HomeLink className="inline-flex items-center gap-2.5" aria-label="Foursight home">
      <LogoMark size={size} />
      <span className="font-display font-semibold tracking-tight text-foreground" style={{ fontSize: size * 0.72 }}>
        Foursight
      </span>
    </HomeLink>
  );
}

export function Credit() {
  return (
    <>
      Built by{" "}
      <a href={ME} target="_blank" rel="noopener noreferrer" className="text-foreground hover:text-brand transition-colors">
        h0i5
      </a>
    </>
  );
}

/**
 * NSE open or closed, with a dot. The box is a fixed height and nothing sits after it,
 * so the label arriving after the page loads can't move anything.
 */
export function MarketLine({ className }: { className?: string }) {
  const s = useMarketStatus();
  return (
    <p className={cn("flex h-6 items-center gap-2 text-[13px] text-muted-foreground", className)}>
      <span
        aria-hidden
        className={cn("size-2 shrink-0 rounded-full transition-colors", s == null ? "bg-border" : s.open ? "bg-brand shadow-[0_0_0_3px_rgb(var(--brand)/0.18)]" : "bg-muted-foreground/50")}
      />
      <Tooltip content={s?.label} truncated describe={false}>
        <span className={cn("truncate transition-opacity", s == null && "opacity-0")}>{s?.label ?? "Market status"}</span>
      </Tooltip>
    </p>
  );
}
