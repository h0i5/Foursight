/* eslint-disable @next/next/no-img-element */
"use client";
import { useState, useSyncExternalStore } from "react";
import { cn } from "@/app/lib/utils";
import { isLogoUrl, seenLogo, subscribeLogos } from "@/app/lib/logos";

/**
 * Round stock icon: the company logo when we have one, otherwise its first
 * letter on a plain neutral circle. Fixed size either way, so rows never shift.
 */
export function Avatar({ symbol, logoUrl, size = 40, className }: { symbol: string; logoUrl?: string; size?: number; className?: string }) {
  const seen = useSyncExternalStore(subscribeLogos, () => seenLogo(symbol), () => undefined);
  const url = isLogoUrl(logoUrl) ? logoUrl : seen;
  // A logo that fails to load falls back to the letter, not an empty circle.
  const [broken, setBroken] = useState<string | null>(null);
  const showLogo = url && broken !== url;
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-grid place-items-center rounded-full bg-muted overflow-hidden shrink-0 font-display font-semibold text-muted-foreground",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {showLogo ? (
        <img
          key={url}
          src={url}
          alt=""
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          className="w-[62%] h-[62%] object-contain"
          loading="lazy"
          decoding="async"
          onError={() => setBroken(url)}
        />
      ) : (
        symbol.replace(/[^A-Z0-9]/gi, "").charAt(0).toUpperCase() || "?"
      )}
    </span>
  );
}
