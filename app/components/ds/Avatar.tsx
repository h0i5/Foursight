/* eslint-disable @next/next/no-img-element */
"use client";
import { useState } from "react";
import { cn } from "@/app/lib/utils";

const HUES = ["#037a68", "#e8590c", "#7048e8", "#0c8599", "#d6336c", "#1971c2", "#f08c00", "#2f9e44"];

function hueFor(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
}

/** Round stock icon: the company logo when we have one, otherwise its first letter on a soft tint. */
export function Avatar({ symbol, logoUrl, size = 40, className }: { symbol: string; logoUrl?: string; size?: number; className?: string }) {
  const c = hueFor(symbol);
  // A logo that fails to load falls back to the letter, not an empty circle.
  const [broken, setBroken] = useState(false);
  if (logoUrl && !broken) {
    return (
      <span
        className={cn("inline-grid place-items-center rounded-full bg-muted overflow-hidden shrink-0", className)}
        style={{ width: size, height: size }}
      >
        <img src={logoUrl} alt="" className="w-[62%] h-[62%] object-contain" loading="lazy" onError={() => setBroken(true)} />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={cn("inline-grid place-items-center rounded-full shrink-0 font-display font-semibold", className)}
      style={{ width: size, height: size, fontSize: size * 0.4, color: c, background: `color-mix(in srgb, ${c} 14%, transparent)` }}
    >
      {symbol.replace(/[^A-Z0-9]/gi, "").charAt(0) || "?"}
    </span>
  );
}
