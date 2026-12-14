"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/app/lib/utils";
import type { MapSector, MapStock } from "@/app/lib/api";
import { pct } from "@/app/lib/format";
import { squarify, tileTone, type Rect } from "@/app/lib/treemap";
import { track } from "@/app/lib/analytics";
import { haptic } from "@/app/lib/haptics";
import { Sheet } from "@/app/components/ds/Sheet";
import { StockRow } from "@/app/components/ds/StockRow";

/** One speed and curve for the map's motion, the same as sheets and switches. */
const MS = 420;
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

const tone = (p: number) => (p >= 0.05 ? "text-positive" : p <= -0.05 ? "text-negative" : "text-muted-foreground");
const spoken = (s: MapStock) => `${s.name}, ${s.changePct >= 0 ? "up" : "down"} ${Math.abs(s.changePct).toFixed(2)}% today`;

/** The colour of a tile, a swatch or a bar: today's change on the map's scale. */
function heat(changePct: number) {
  const { t, ink, up } = tileTone(changePct);
  return {
    ink,
    style: { ["--t" as string]: t, ["--map-hue" as string]: up === null ? undefined : up ? "var(--positive)" : "var(--negative)" } as React.CSSProperties,
  };
}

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
    const sym = stock.symbol.length * size * 0.66 + 6 < w && h >= size + 6;
    if (!sym) continue;
    const sub = h > size * 2.8 && pct(stock.changePct).length * (size - 1) * 0.58 + 6 < w;
    return { size, sym, sub };
  }
  return { size: 10, sym: false, sub: false };
}

/* ─── A. One map, tap a sector to zoom in ─────────────────────────────── */

const RATIO = 1.3; // height / width
const GAP = 2;
const HEAD = 18;
const BAR = 48; // the zoomed sector's own header, inside the map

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

/**
 * The whole index as one map, the way TradingView, Finviz and most heat map apps show it on a
 * phone. Sectors are too small to tap stock by stock, so a tap opens the sector: its tiles grow
 * from where they were to fill the map, and the rest fade away. In a sector, a tile opens the stock.
 */
export function ZoomMap({ sectors }: { sectors: MapSector[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const h = Math.round(w * RATIO);
  const [zoom, setZoom] = useState<string | null>(null);
  const all = useMemo(() => (w ? overview(sectors, { x: 0, y: 0, w, h }) : []), [sectors, w, h]);
  const open = all.find((p) => p.sector.name === zoom) ?? null;
  const zoomed = useMemo(() => {
    if (!open) return null;
    const box = { x: 0, y: BAR, w, h: h - BAR };
    const r = squarify(open.sector.stocks.map((s) => s.cap), box);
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
                const { ink, style } = heat(stock.changePct);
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
                    className={cn("map-tile map-in absolute flex flex-col items-center justify-center overflow-hidden leading-tight", r.w > 24 && r.h > 24 ? "rounded-lg" : "rounded-[3px]")}
                    style={{
                      ...style,
                      left: r.x,
                      top: r.y,
                      width: r.w,
                      height: r.h,
                      opacity: hide ? 0 : 1,
                      pointerEvents: mine ? "auto" : "none",
                      transition: `left ${MS}ms ${EASE}, top ${MS}ms ${EASE}, width ${MS}ms ${EASE}, height ${MS}ms ${EASE}, opacity ${hide ? 180 : 320}ms ease`,
                      ["--i" as string]: Math.min(n, 60),
                    }}
                  >
                    <span aria-hidden className="num font-semibold truncate max-w-full px-1 transition-opacity duration-200" style={{ fontSize: l.size, opacity: l.sym ? 1 : 0 }}>
                      {stock.symbol}
                    </span>
                    {l.sym && l.sub && (
                      <span aria-hidden className="map-sub num truncate max-w-full px-1" style={{ fontSize: l.size - 1 }}>
                        {pct(stock.changePct)}
                      </span>
                    )}
                  </Link>
                );
              });
            })}

            {/* Overview: each sector is one button, with its name and change on the bigger ones. */}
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
              <button type="button" onClick={() => go(null)} tabIndex={open ? 0 : -1} aria-label="All sectors" className="hit flex h-9 items-center gap-0.5 rounded-full pl-1 pr-2 text-sm font-semibold active:bg-muted">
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

/** The colour scale, as TradingView shows under its map. */
function Legend() {
  return (
    <div aria-hidden className="mt-3 flex items-center gap-2 text-xs text-muted-foreground num">
      <span>−3%</span>
      <span className="map-legend h-1.5 flex-1 rounded-full" />
      <span>+3%</span>
    </div>
  );
}

/* ─── B. Sector chips over a grid of equal tiles ──────────────────────── */

const GRID_ALL = 12;

/**
 * TradingView's "mono size" map and Dhan's grid: every stock the same size, so each one can be
 * read and tapped. Sector chips pick what the grid shows; switching plays the tiles in.
 */
export function GridMap({ sectors }: { sectors: MapSector[] }) {
  const [pick, setPick] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const chips = useRef<HTMLDivElement>(null);
  const stocks = useMemo(() => {
    const list = pick ? sectors.find((s) => s.name === pick)?.stocks ?? [] : sectors.flatMap((s) => s.stocks);
    return [...list].sort((a, b) => b.cap - a.cap);
  }, [sectors, pick]);
  const whole = useMemo(() => {
    const cap = sectors.reduce((a, s) => a + s.cap, 0);
    return cap ? sectors.reduce((a, s) => a + s.changePct * s.cap, 0) / cap : 0;
  }, [sectors]);
  const shown = more || stocks.length <= GRID_ALL + 3 ? stocks : stocks.slice(0, GRID_ALL);

  const choose = (name: string | null, el: HTMLElement) => {
    haptic("select");
    setPick(name);
    setMore(false);
    if (name) track("map-sector-open");
    el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  };

  const chip = (name: string | null, label: string, change: number) => {
    const on = pick === name;
    return (
      <button
        key={label}
        type="button"
        aria-pressed={on}
        onClick={(e) => choose(name, e.currentTarget)}
        className={cn(
          "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors duration-200",
          on ? "bg-foreground text-background" : "bg-muted text-foreground",
        )}
      >
        {label}
        <span className={cn("num", on ? "opacity-70" : tone(change))}>{pct(change)}</span>
      </button>
    );
  };

  return (
    <div className="md:hidden">
      <div ref={chips} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {chip(null, "All", whole)}
        {sectors.map((s) => chip(s.name, s.name, s.changePct))}
      </div>
      <div key={`${pick}-${more}`} className="mt-3 grid grid-cols-3 gap-1.5">
        {shown.map((s, i) => {
          const { ink, style } = heat(s.changePct);
          return (
            <Link
              key={s.symbol}
              href={`/stocks/${encodeURIComponent(s.symbol)}`}
              prefetch={false}
              aria-label={spoken(s)}
              data-ink={ink}
              onClick={() => track("map-stock-open")}
              className="map-tile map-in flex aspect-[5/4] flex-col justify-between rounded-xl p-2.5"
              style={{ ...style, ["--i" as string]: Math.min(i, 24) }}
            >
              <span className="num truncate text-[13px] font-semibold leading-tight">{s.symbol}</span>
              <span className="map-sub num text-xs leading-tight">{pct(s.changePct)}</span>
            </Link>
          );
        })}
      </div>
      {stocks.length > GRID_ALL + 3 ? (
        <button type="button" onClick={() => setMore((m) => !m)} className="hit mt-2 h-11 text-sm font-semibold text-brand">
          {more ? "Show fewer" : `Show all ${stocks.length}`}
        </button>
      ) : (
        <div aria-hidden className="mt-2 h-11" />
      )}
    </div>
  );
}

/* ─── C. Sector bars, a sheet for each ────────────────────────────────── */

/**
 * Sectors ranked by today's change, each a bar from the zero line, as brokers show sector
 * performance. A tap opens the sector in a sheet: its map, then its stocks.
 */
export function BarsMap({ sectors }: { sectors: MapSector[] }) {
  const [open, setOpen] = useState<MapSector | null>(null);
  const [shown, setShown] = useState(false);
  const rows = useMemo(() => [...sectors].sort((a, b) => b.changePct - a.changePct), [sectors]);
  const max = Math.max(0.5, ...rows.map((s) => Math.abs(s.changePct)));
  return (
    <div className="md:hidden">
      {rows.map((s, i) => {
        const up = s.changePct >= 0;
        const len = (Math.abs(s.changePct) / max) * 50;
        return (
          <button
            key={s.name}
            type="button"
            onClick={() => {
              haptic("select");
              setOpen(s);
              setShown(true);
              track("map-sector-open");
            }}
            className="row-hover -mx-3 flex h-12 w-[calc(100%+1.5rem)] items-center gap-3 px-3 text-left"
          >
            <span className="w-[38%] min-w-0 truncate text-[15px] font-semibold">{s.name}</span>
            <span aria-hidden className="relative h-full flex-1">
              <span className="absolute inset-y-3 left-1/2 w-px bg-border" />
              <span
                className={cn("bar-in absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full", up ? "bg-positive" : "bg-negative")}
                style={{
                  [up ? "left" : "right"]: "50%",
                  width: `max(4px, ${len}%)`,
                  transformOrigin: up ? "left" : "right",
                  ["--i" as string]: i,
                }}
              />
            </span>
            <span className={cn("num w-16 shrink-0 text-right text-sm font-semibold", tone(s.changePct))}>{pct(s.changePct)}</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        );
      })}
      <Sheet open={shown} onClose={() => setShown(false)} title={open?.name}>
        {open && <SectorSheet sector={open} />}
      </Sheet>
    </div>
  );
}

function SectorSheet({ sector }: { sector: MapSector }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const H = 200;
  const tiles = useMemo(() => {
    if (!w) return [];
    const r = squarify(sector.stocks.map((s) => s.cap), { x: 0, y: 0, w, h: H });
    return sector.stocks.map((stock, i) => ({ stock, r: r[i] }));
  }, [sector, w]);
  const list = [...sector.stocks].sort((a, b) => b.changePct - a.changePct);
  return (
    <div className="pb-4">
      <p className="mb-3 text-sm text-muted-foreground">
        <span className={cn("num font-semibold", tone(sector.changePct))}>{pct(sector.changePct)}</span> today · {sector.stocks.length}{" "}
        {sector.stocks.length === 1 ? "stock" : "stocks"}
      </p>
      <div ref={ref} className="relative" style={{ height: H }}>
        {tiles.map(({ stock, r }, i) => {
          const { ink, style } = heat(stock.changePct);
          const l = labels(stock, r.w - 2, r.h - 2);
          return (
            <Link
              key={stock.symbol}
              href={`/stocks/${encodeURIComponent(stock.symbol)}`}
              prefetch={false}
              aria-label={spoken(stock)}
              data-ink={ink}
              className="map-tile map-in absolute flex flex-col items-center justify-center overflow-hidden rounded-lg leading-tight"
              style={{ ...style, left: r.x + 1, top: r.y + 1, width: r.w - 2, height: r.h - 2, ["--i" as string]: i }}
            >
              {l.sym && (
                <span className="num font-semibold truncate max-w-full px-1" style={{ fontSize: l.size }}>
                  {stock.symbol}
                </span>
              )}
              {l.sub && (
                <span className="map-sub num truncate max-w-full px-1" style={{ fontSize: l.size - 1 }}>
                  {pct(stock.changePct)}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <div className="mt-4">
        {list.map((s) => (
          <StockRow key={s.symbol} symbol={s.symbol} name={s.name} ltp={s.price} change={(s.price * s.changePct) / (100 + s.changePct)} changePct={s.changePct} />
        ))}
      </div>
    </div>
  );
}

