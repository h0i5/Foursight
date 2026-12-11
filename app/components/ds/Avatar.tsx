/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/app/lib/utils";

/**
 * Round stock icon. Shows the company's first letter on a plain neutral circle, and fades the
 * logo in over it once /logo/<SYMBOL> loads. A stock with no logo keeps the letter. Fixed size
 * either way, so rows never shift.
 */
export function Avatar({ symbol, size = 40, className }: { symbol: string; size?: number; className?: string }) {
  return <AvatarInner key={symbol} symbol={symbol} size={size} className={className} />;
}

function AvatarInner({ symbol, size, className }: { symbol: string; size: number; className?: string }) {
  const [state, setState] = useState<"loading" | "ok" | "none">("loading");
  const img = useRef<HTMLImageElement>(null);
  // A cached image can finish loading before React attaches onLoad, so check once on mount.
  useEffect(() => {
    const el = img.current;
    if (el?.complete) setState(el.naturalWidth > 0 ? "ok" : "none");
  }, []);
  const letter = symbol.replace(/[^A-Z0-9]/gi, "").charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-grid place-items-center rounded-full overflow-hidden shrink-0 font-display font-semibold transition-colors",
        state === "ok" ? "bg-white ring-1 ring-inset ring-black/5" : "bg-muted text-muted-foreground",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {state !== "ok" && letter}
      {state !== "none" && (
        <img
          ref={img}
          src={`/logo/${encodeURIComponent(symbol)}`}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className={cn(
            "absolute inset-0 h-full w-full object-contain p-[12%] transition-opacity duration-200",
            state === "ok" ? "opacity-100" : "opacity-0",
          )}
          onLoad={() => setState("ok")}
          onError={() => setState("none")}
        />
      )}
    </span>
  );
}
