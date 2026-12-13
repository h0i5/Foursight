/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/app/lib/utils";
import { initials, tintHue, TILE_RADIUS } from "@/app/lib/logo-tile";
import { logoUrl } from "@/app/lib/site";

/**
 * Stock icon: one rounded-square tile for every stock, so rows line up whatever shape the
 * company's logo is.
 *
 * - A logo with its own square background (a coloured square with a mark on it) fills the tile,
 *   so it reads as an app icon.
 * - Any other logo (round, a wordmark, a mark on white or on nothing) sits inside the tile on
 *   white, with room around it, never cropped.
 * - A stock with no logo shows the company's initials on a soft tint. While the logo loads the
 *   tile shows the initials on plain grey.
 * Fixed size in every state, so rows never shift.
 */
export function Avatar({ symbol, name, size = 40, className }: { symbol: string; name?: string; size?: number; className?: string }) {
  return <AvatarInner key={symbol} symbol={symbol} name={name} size={size} className={className} />;
}

type Fit = "inset" | "fill";
// How each logo sits, worked out once per page visit, so a list that re-renders doesn't redo it.
const fits = new Map<string, Fit>();

/**
 * "fill" when the logo is a square with its own coloured background reaching the edges (points
 * near its corners and the middle of each edge are opaque, alike and not white); "inset" for
 * everything else. Logos come from the assets bucket, which allows CORS, and load with
 * crossOrigin="anonymous", so the canvas can read them.
 */
function fitOf(img: HTMLImageElement): Fit {
  try {
    const { naturalWidth: w, naturalHeight: h } = img;
    // An SVG with no size of its own reports 0 x 0; logos like that are drawn square.
    if (w && h && Math.abs(w / h - 1) > 0.08) return "inset";
    const n = 64;
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return "inset";
    ctx.drawImage(img, 0, 0, n, n);
    const data = ctx.getImageData(0, 0, n, n).data;
    const at = (x: number, y: number) => {
      const i = (Math.round(y) * n + Math.round(x)) * 4;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    };
    // 12% in from each corner: outside a round logo, inside a square one even with rounded corners.
    const d = n * 0.12;
    const corners = [at(d, d), at(n - 1 - d, d), at(d, n - 1 - d), at(n - 1 - d, n - 1 - d)];
    const edges = [at(n / 2, 1), at(n / 2, n - 2), at(1, n / 2), at(n - 2, n / 2)];
    if ([...corners, ...edges].some((p) => p[3] < 250)) return "inset";
    if (corners.every((p) => Math.min(p[0], p[1], p[2]) > 238)) return "inset";
    const [a] = corners;
    const alike = corners.every((p) => Math.abs(p[0] - a[0]) + Math.abs(p[1] - a[1]) + Math.abs(p[2] - a[2]) < 48);
    return alike ? "fill" : "inset";
  } catch {
    return "inset";
  }
}

function AvatarInner({ symbol, name, size, className }: { symbol: string; name?: string; size: number; className?: string }) {
  const [state, setState] = useState<"loading" | "ok" | "none">("loading");
  const [fit, setFit] = useState<Fit>("inset");
  const img = useRef<HTMLImageElement>(null);
  // Called once the image has loaded. (An SVG without a size of its own can report a natural
  // width of 0 even then, so that's checked only for an image found already complete.)
  const loaded = (el: HTMLImageElement) => {
    const f = fits.get(symbol) ?? fitOf(el);
    fits.set(symbol, f);
    setFit(f);
    setState("ok");
  };
  // A cached image can finish loading before React attaches onLoad, so check once on mount.
  useEffect(() => {
    const el = img.current;
    if (el?.complete) {
      if (el.naturalWidth > 0) loaded(el);
      else setState("none");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const letters = initials(symbol, name, size < 28 ? 1 : 2);
  return (
    <span
      aria-hidden
      data-logo-tile={state === "ok" ? fit : state}
      className={cn(
        "relative inline-grid place-items-center overflow-hidden shrink-0 font-display font-semibold leading-none transition-colors",
        state === "ok" && "bg-white",
        state === "loading" && "bg-muted text-muted-foreground",
        state === "none" &&
          "bg-[hsl(var(--tint)_42%_92%)] text-[hsl(var(--tint)_38%_32%)] dark:bg-[hsl(var(--tint)_22%_22%)] dark:text-[hsl(var(--tint)_45%_80%)]",
        className,
      )}
      style={{
        width: size,
        height: size,
        // A box around the tile can set --tile-radius to round it to match (see logo-tile.ts).
        borderRadius: `var(--tile-radius, ${TILE_RADIUS * 100}%)`,
        fontSize: size * (letters.length > 1 ? 0.36 : 0.42),
        letterSpacing: letters.length > 1 ? "-0.02em" : undefined,
        ["--tint" as string]: tintHue(symbol),
      }}
    >
      {state !== "ok" && letters}
      {state !== "none" && (
        <img
          ref={img}
          src={logoUrl(symbol)}
          crossOrigin="anonymous"
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className={cn(
            "absolute inset-0 h-full w-full transition-opacity duration-200",
            fit === "fill" ? "object-cover" : "object-contain p-[15%]",
            state === "ok" ? "opacity-100" : "opacity-0",
          )}
          onLoad={(e) => loaded(e.currentTarget)}
          onError={() => setState("none")}
        />
      )}
      {/* Hairline edge drawn over the logo, so a black or white logo that fills the tile still
          shows its edge on a page of the same colour. */}
      {state === "ok" && (
        <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-black/[0.06] dark:ring-white/[0.14]" />
      )}
    </span>
  );
}
