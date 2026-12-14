"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/app/lib/utils";
import type { MapSector, MapStock } from "@/app/lib/api";
import { pct } from "@/app/lib/format";
import { squarify, tileTone, type Rect } from "@/app/lib/treemap";
import { track } from "@/app/lib/analytics";
import { haptic } from "@/app/lib/haptics";

/** One speed and curve for the map's motion, the same as sheets and switches. */
const MS = 420;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
/** The map's height over its width. The skeleton holds exactly this. */
const RATIO = 1.3;
const GAP = 2;
const HEAD = 18;
/** The open sector's own header, inside the map. */
const BAR = 48;

const tone = (p: number) => (p >= 0.05 ? "text-positive" : p <= -0.05 ? "text-negative" : "text-muted-foreground");
const spoken = (s: MapStock) => `${s.name}, ${s.changePct >= 0 ? "up" : "down"} ${Math.abs(s.changePct).toFixed(2)}% today`;

/** Width of a box, kept up to date. 0 until measured. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setW(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** What fits in a tile of this size: the symbol, then the change under it. */
function labels(stock: MapStock, w: number, h: number) {
  for (const size of w > 110 && h > 70 ? [15, 12, 10] : [12, 10]) {
    if (!(stock.symbol.length * size * 0.72 + 8 < w && h >= size + 6)) continue;
    const sub = h > size * 2.8 && pct(stock.changePct).length * (size - 1) * 0.64 + 8 < w;
    return { size, sym: true, sub };
  }
  return { size: 10, sym: false, sub: false };
}

type Placed = { sector: MapSector; r: Rect; head: boolean; tiles: Map<string, Rect> };

function overview(sectors: MapSector[], box: Rect): Placed[] {
  const rects = squarify(sectors.map((s) => s.cap), box);
  return sectors.map((sector, i) => {
    const r = rects[i];
    const inner = { x: r.x + GAP, y: r.y + GAP, w: Math.max(0, r.w - 2 * GAP), h: Math.max(0, r.h - 2 * GAP) };
    const head = inner.w > 64 && inner.h > 54;
    const area = { x: inner.x, y: inner.y + (head ? HEAD : 0), w: inner.w, h: inner.h - (head ? HEAD : 0) };
    const tr = squarify(sector.stocks.map((s) => s.cap), area);
    return { sector, r: inner, head, tiles: new Map(sector.stocks.map((s, j) => [s.symbol, tr[j]])) };
  });
}

/** The colour scale, as TradingView shows under its map. */
function Legend() {
  return (
    <div aria-hidden className="mt-3 flex h-4 items-center gap-2 text-xs text-muted-foreground num">
      <span>−3%</span>
      <span className="map-legend h-1.5 flex-1 rounded-full" />
      <span>+3%</span>
    </div>
  );
}

/**
 * Phones: the whole index as one map, the way TradingView, Finviz and FYERS show it. Sectors are
 * too small to tap stock by stock, so a tap opens the sector: its tiles grow from where they were
 * to fill the map and the rest fade away. In a sector, a tile opens the stock.
 */
export function PhoneMap({ sectors }: { sectors: MapSector[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const h = Math.round(w * RATIO);
  const [zoom, setZoom] = useState<string | null>(null);
  const all = useMemo(() => (w ? overview(sectors, { x: 0, y: 0, w, h }) : []), [sectors, w, h]);
  const open = all.find((p) => p.sector.name === zoom) ?? null;
  const zoomed = useMemo(() => {
    if (!open) return null;
    const r = squarify(open.sector.stocks.map((s) => s.cap), { x: 0, y: BAR, w, h: h - BAR });
    return new Map(open.sector.stocks.map((s, i) => [s.symbol, { x: r[i].x + GAP / 2, y: r[i].y + GAP / 2, w: r[i].w - GAP, h: r[i].h - GAP }]));
  }, [open, w, h]);
  const go = (name: string | null) => {
    haptic("select");
    setZoom(name);
    if (name) track("map-sector-open");
  };

  let i = 0;
  return (
    <div className="md:hidden">
      <div ref={ref} className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: `1 / ${RATIO}` }}>
        {!w ? (
          <div aria-hidden className="h-full w-full animate-pulse bg-muted" />
        ) : (
          <>
            {all.map((p) => {
              const mine = zoom === p.sector.name;
              const hide = zoom !== null && !mine;
              return p.sector.stocks.map((stock) => {
                const o = p.tiles.get(stock.symbol)!;
                const r = mine && zoomed ? zoomed.get(stock.symbol)! : { x: o.x + 1, y: o.y + 1, w: o.w - 2, h: o.h - 2 };
                if (r.w < 1 || r.h < 1) return null;
                const { t, ink, up } = tileTone(stock.changePct);
                const l = labels(stock, r.w, r.h);
                const n = i++;
                return (
                  <Link
                    key={stock.symbol}
                    href={`/stocks/${encodeURIComponent(stock.symbol)}`}
                    prefetch={false}
                    tabIndex={mine ? 0 : -1}
                    aria-hidden={!mine}
                    aria-label={spoken(stock)}
                    data-ink={ink}
                    onClick={() => track("map-stock-open")}
                    className={cn(
                      "map-tile map-in map-move absolute flex flex-col items-center justify-center overflow-hidden leading-tight",
                      r.w > 24 && r.h > 24 ? "rounded-lg" : "rounded-[3px]",
                    )}
                    style={{
                      ["--t" as string]: t,
                      ["--map-hue" as string]: up === null ? undefined : up ? "var(--positive)" : "var(--negative)",
                      ["--i" as string]: Math.min(n, 60),
                      left: r.x,
                      top: r.y,
                      width: r.w,
                      height: r.h,
                      opacity: hide ? 0 : 1,
                      pointerEvents: mine ? "auto" : "none",
                      transition: `left ${MS}ms ${EASE}, top ${MS}ms ${EASE}, width ${MS}ms ${EASE}, height ${MS}ms ${EASE}, opacity ${hide ? 180 : 320}ms ease`,
                    }}
                  >
                    <span aria-hidden className="num max-w-full truncate px-1 font-semibold transition-opacity duration-200" style={{ fontSize: l.size, opacity: l.sym ? 1 : 0 }}>
                      {stock.symbol}
                    </span>
                    {l.sym && l.sub && (
                      <span aria-hidden className="map-sub num max-w-full truncate px-1" style={{ fontSize: l.size - 1 }}>
                        {pct(stock.changePct)}
                      </span>
                    )}
                  </Link>
                );
              });
            })}

            {/* All sectors: each one is a button, with its name and change on the bigger ones. */}
            {all.map((p) => (
              <button
                key={p.sector.name}
                type="button"
                tabIndex={zoom ? -1 : 0}
                aria-hidden={!!zoom}
                aria-label={`Open ${p.sector.name}, ${pct(p.sector.changePct)} today`}
                onClick={() => go(p.sector.name)}
                className="map-sector absolute flex flex-col items-stretch justify-start rounded-lg text-left"
                style={{ left: p.r.x, top: p.r.y, width: p.r.w, height: p.r.h, opacity: zoom ? 0 : 1, pointerEvents: zoom ? "none" : "auto" }}
              >
                {p.head && (
                  <span className="flex h-[18px] items-center gap-1 px-1 text-[11px] font-semibold leading-none">
                    <span className="truncate uppercase tracking-wide text-muted-foreground">{p.sector.name}</span>
                    {p.sector.name.length * 7 + 48 < p.r.w && <span className={cn("num shrink-0", tone(p.sector.changePct))}>{pct(p.sector.changePct)}</span>}
                  </span>
                )}
              </button>
            ))}

            {/* In a sector: its own header, with the way back. */}
            <div
              className="absolute inset-x-0 top-0 flex items-center gap-2 pr-1"
              style={{ height: BAR, opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none", transition: `opacity ${open ? 320 : 160}ms ease ${open ? 120 : 0}ms` }}
            >
              <button
                type="button"
                onClick={() => go(null)}
                tabIndex={open ? 0 : -1}
                aria-hidden={!open}
                aria-label="All sectors"
                className="hit flex h-9 items-center gap-0.5 rounded-full pl-1 pr-2 text-sm font-semibold active:bg-muted"
              >
                <ChevronLeft className="h-5 w-5" />
                {open?.sector.name}
              </button>
              {open && <span className={cn("num text-sm font-semibold", tone(open.sector.changePct))}>{pct(open.sector.changePct)}</span>}
              {open && (
                <span className="ml-auto text-sm text-muted-foreground">
                  {open.sector.stocks.length} {open.sector.stocks.length === 1 ? "stock" : "stocks"}
                </span>
              )}
            </div>
          </>
        )}
      </div>
      <Legend />
    </div>
  );
}

/** The same boxes as the map: its shape, then the scale. */
export function PhoneMapSkeleton() {
  return (
    <div aria-hidden className="md:hidden">
      <div className="animate-pulse rounded-2xl bg-muted" style={{ aspectRatio: `1 / ${RATIO}` }} />
      <Legend />
    </div>
  );
}
