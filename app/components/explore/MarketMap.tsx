"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { getMarketMap, type MapSector, type MapStock, type MapUniverse, type MarketMap as MapData } from "@/app/lib/api";
import { croreCap, pct, price } from "@/app/lib/format";
import { squarify, tileTone, type Rect } from "@/app/lib/treemap";
import { track } from "@/app/lib/analytics";
import { Segmented } from "@/app/components/ds/Segmented";
import { Skeleton } from "@/app/components/ds/Skeleton";
import { BarsMap, GridMap, ZoomMap } from "./PhoneMap";

/** The map's height on larger screens. The skeleton holds exactly this. */
const MAP_H = 480;
/** Sector rows a phone shows before "Show all sectors". The skeleton holds exactly this many. */
const PHONE_ROWS = 8;
/** A phone's opened sector: its own small map. */
const MINI_H = 220;
const GAP = 2;
const HEAD = 22;

const UNIVERSES: { value: MapUniverse; label: string }[] = [
  { value: "50", label: "Nifty 50" },
  { value: "100", label: "Nifty 100" },
  { value: "500", label: "Nifty 500" },
];

const tone = (p: number) => (p >= 0.05 ? "text-positive" : p <= -0.05 ? "text-negative" : "text-muted-foreground");
const spoken = (s: MapStock) => `${s.name}, ${s.changePct >= 0 ? "up" : "down"} ${Math.abs(s.changePct).toFixed(2)}% today`;

/** Width of a box, kept up to date. 0 until measured, so the first paint is the skeleton. */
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

type Placed = { stock: MapStock; r: Rect };
type PlacedSector = { sector: MapSector; r: Rect; head: boolean; tiles: Placed[] };

function layout(sectors: MapSector[], box: Rect): PlacedSector[] {
  const rects = squarify(sectors.map((s) => s.cap), box);
  return sectors.map((sector, i) => {
    const r = rects[i];
    const inner = { x: r.x + GAP, y: r.y + GAP, w: Math.max(0, r.w - 2 * GAP), h: Math.max(0, r.h - 2 * GAP) };
    const head = inner.w > 72 && inner.h > 64;
    const area = { x: inner.x, y: inner.y + (head ? HEAD : 0), w: inner.w, h: inner.h - (head ? HEAD : 0) };
    const tr = squarify(sector.stocks.map((s) => s.cap), area);
    return { sector, r: inner, head, tiles: sector.stocks.map((stock, j) => ({ stock, r: tr[j] })) };
  });
}

function Tile({ p, onHover, onPick }: { p: Placed; onHover?: (p: Placed | null) => void; onPick: () => void }) {
  const { stock, r } = p;
  const x = r.x + 1;
  const y = r.y + 1;
  const w = Math.max(0, r.w - 2);
  const h = Math.max(0, r.h - 2);
  if (w < 2 || h < 2) return null;
  const { t, ink, up } = tileTone(stock.changePct);
  const size = w > 120 && h > 70 ? 15 : w > 56 && h > 34 ? 12 : 10;
  const fits = stock.symbol.length * size * 0.7 + 8 < w && h >= 18;
  const twoLines = fits && h > size * 2.8 && pct(stock.changePct).length * (size - 1) * 0.62 + 8 < w;
  return (
    <Link
      href={`/stocks/${encodeURIComponent(stock.symbol)}`}
      prefetch={false}
      aria-label={spoken(stock)}
      data-ink={ink}
      onClick={onPick}
      onPointerEnter={() => onHover?.(p)}
      onPointerLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(p)}
      onBlur={() => onHover?.(null)}
      className={cn("map-tile absolute flex flex-col items-center justify-center overflow-hidden leading-tight", w > 24 && h > 24 ? "rounded-md" : "rounded-[3px]")}
      style={{ left: x, top: y, width: w, height: h, ["--t" as string]: t, ["--map-hue" as string]: up === null ? undefined : up ? "var(--positive)" : "var(--negative)" }}
    >
      {fits && (
        <span aria-hidden className="num font-semibold truncate max-w-full px-1" style={{ fontSize: size }}>
          {stock.symbol}
        </span>
      )}
      {twoLines && (
        <span aria-hidden className="map-sub num truncate max-w-full px-1" style={{ fontSize: size - 1 }}>
          {pct(stock.changePct)}
        </span>
      )}
    </Link>
  );
}

/** What a tile shows on hover or focus, inside the map's box so nothing below moves. */
function HoverCard({ p, box }: { p: Placed; box: { w: number; h: number } }) {
  const CW = 232;
  const CH = 104;
  const { stock, r } = p;
  let left = r.x + r.w / 2 - CW / 2;
  left = Math.max(0, Math.min(box.w - CW, left));
  let top = r.y + r.h + 6;
  if (top + CH > box.h) top = r.y - CH - 6;
  top = Math.max(0, Math.min(box.h - CH, top));
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 rounded-2xl bg-popover ring-1 ring-border shadow-[0_16px_48px_-12px_rgb(0_0_0/0.35)] px-4 py-3"
      style={{ left, top, width: CW, height: CH }}
    >
      <p className="font-semibold truncate">{stock.name}</p>
      <p className="text-sm text-muted-foreground">{stock.symbol}</p>
      <div className="mt-1.5 flex items-baseline justify-between gap-3 num text-sm">
        <span>
          ₹{price(stock.price)} <span className={tone(stock.changePct)}>{pct(stock.changePct)}</span>
        </span>
        <span className="text-muted-foreground">{croreCap(stock.cap)}</span>
      </div>
    </div>
  );
}

/** The map on larger screens: sectors as blocks, stocks as tiles. A sector's name opens it on its own. */
function Treemap({ sectors }: { sectors: MapSector[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [zoom, setZoom] = useState<string | null>(null);
  const [hover, setHover] = useState<Placed | null>(null);
  const placed = useMemo(() => {
    const shown = zoom ? sectors.filter((s) => s.name === zoom) : sectors;
    return w ? layout(shown, { x: 0, y: 0, w, h: MAP_H }) : [];
  }, [sectors, zoom, w]);
  const pick = () => track("map-stock-open");

  return (
    <div ref={ref} className="relative hidden md:block" style={{ height: MAP_H }} onPointerLeave={() => setHover(null)}>
      {!w ? (
        <Skeleton className="h-full w-full rounded-2xl" />
      ) : (
        placed.map((s) => (
          <div key={s.sector.name} role="group" aria-label={`${s.sector.name}, ${pct(s.sector.changePct)} today`}>
            {s.head && (() => {
              // Name and change when both fit, the name alone when only it does, else nothing.
              const nameW = s.sector.name.length * 7.6 + (zoom ? 96 : 8);
              const showName = nameW < s.r.w;
              const showPct = nameW + 52 < s.r.w;
              return (
              <div className="absolute flex items-center gap-1.5 text-xs font-semibold" style={{ left: s.r.x, top: s.r.y, width: s.r.w, height: HEAD }}>
                {zoom ? (
                  <button type="button" onClick={() => setZoom(null)} className="hit flex items-center gap-0.5 rounded-full text-muted-foreground hover:text-foreground">
                    <ChevronLeft className="h-3.5 w-3.5" />
                    All sectors
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={!!zoom}
                  aria-label={zoom ? undefined : `Open ${s.sector.name}`}
                  onClick={() => {
                    setHover(null);
                    setZoom(s.sector.name);
                    track("map-sector-open");
                  }}
                  className={cn("flex min-w-0 items-center gap-1.5 rounded-full pl-1", zoom ? "cursor-default" : "hover:text-foreground", "text-muted-foreground uppercase tracking-wide")}
                >
                  {showName && <span className="whitespace-nowrap">{s.sector.name}</span>}
                  {showPct && <span className={cn("num normal-case tracking-normal", tone(s.sector.changePct))}>{pct(s.sector.changePct)}</span>}
                </button>
              </div>
              );
            })()}
            {s.tiles.map((p) => (
              <Tile key={p.stock.symbol} p={p} onHover={setHover} onPick={pick} />
            ))}
          </div>
        ))
      )}
      {hover && w > 0 && <HoverCard p={hover} box={{ w, h: MAP_H }} />}
    </div>
  );
}

/** One sector on a phone: its own small map of tiles. */
function MiniMap({ sector }: { sector: MapSector }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const tiles = useMemo(() => {
    if (!w) return [];
    const r = squarify(sector.stocks.map((s) => s.cap), { x: 0, y: 0, w, h: MINI_H });
    return sector.stocks.map((stock, i) => ({ stock, r: r[i] }));
  }, [sector, w]);
  return (
    <div ref={ref} className="relative mb-3" style={{ height: MINI_H }}>
      {tiles.map((p) => (
        <Tile key={p.stock.symbol} p={p} onPick={() => track("map-stock-open")} />
      ))}
    </div>
  );
}

const ROW = "flex items-center gap-3 h-16 -mx-3 px-3";

/** Phones: sectors as a list, biggest first. Tapping one opens its stocks as a small map. */
function SectorList({ sectors }: { sectors: MapSector[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const rows = all ? sectors : sectors.slice(0, PHONE_ROWS);
  return (
    <div className="md:hidden">
      {rows.map((s) => {
        const on = open === s.name;
        return (
          <div key={s.name}>
            <button
              type="button"
              aria-expanded={on}
              onClick={() => {
                setOpen(on ? null : s.name);
                if (!on) track("map-sector-open");
              }}
              className={cn(ROW, "row-hover w-[calc(100%+1.5rem)] text-left")}
            >
              <Swatch changePct={s.changePct} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold truncate">{s.name}</span>
                <span className="block text-sm text-muted-foreground">
                  {s.stocks.length} {s.stocks.length === 1 ? "stock" : "stocks"}
                </span>
              </span>
              <span className={cn("num font-semibold", tone(s.changePct))}>{pct(s.changePct)}</span>
              <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform motion-reduce:transition-none", on && "rotate-180")} />
            </button>
            {on && <MiniMap sector={s} />}
          </div>
        );
      })}
      {sectors.length > PHONE_ROWS ? (
        <button type="button" onClick={() => setAll((a) => !a)} className="hit mt-2 h-11 text-sm font-semibold text-brand">
          {all ? "Show fewer" : `Show all ${sectors.length} sectors`}
        </button>
      ) : (
        <div aria-hidden className="mt-2 h-11" />
      )}
    </div>
  );
}

/** A sector's colour on the phone list, the same scale as the map's tiles. */
function Swatch({ changePct }: { changePct: number }) {
  const { t, up } = tileTone(changePct);
  return (
    <span
      aria-hidden
      className="map-tile h-10 w-10 shrink-0 rounded-xl"
      style={{ ["--t" as string]: t, ["--map-hue" as string]: up === null ? undefined : up ? "var(--positive)" : "var(--negative)" }}
    />
  );
}

function SectorListSkeleton() {
  return (
    <div aria-hidden className="md:hidden">
      {Array.from({ length: PHONE_ROWS }, (_, i) => (
        <div key={i} className={ROW}>
          <span className="h-10 w-10 shrink-0 rounded-xl bg-muted animate-pulse" />
          <span className="min-w-0 flex-1">
            <span className="block leading-6">
              <span className="inline-block align-middle h-[0.75em] w-28 animate-pulse rounded-full bg-muted" />
            </span>
            <span className="block text-sm">
              <span className="inline-block align-middle h-[0.75em] w-16 animate-pulse rounded-full bg-muted" />
            </span>
          </span>
          <span className="inline-block h-[0.75em] w-14 animate-pulse rounded-full bg-muted" />
        </div>
      ))}
      <div className="mt-2 h-11" />
    </div>
  );
}

/**
 * Today's market at a glance on Explore: Nifty 50, 100 or 500, grouped by sector, sized by
 * market cap and coloured by today's change. Hidden when the map can't be loaded at all.
 */
export function MarketMap({ className }: { className?: string }) {
  const [universe, setUniverse] = useState<MapUniverse>("50");
  const [maps, setMaps] = useState<Partial<Record<MapUniverse, MapData>>>({});
  const [hidden, setHidden] = useState(false);
  const data = maps[universe];
  // Preview only: ?map=a|b|c picks a phone layout to compare.
  const [look, setLook] = useState<string | null>(null);
  useEffect(() => setLook(new URLSearchParams(location.search).get("map")), []);

  useEffect(() => {
    if (maps[universe]) return;
    let live = true;
    getMarketMap(universe)
      .then((m) => {
        if (!live) return;
        if (m.available) setMaps((x) => ({ ...x, [universe]: m }));
        else setHidden(true);
      })
      .catch(() => live && setHidden(true));
    return () => {
      live = false;
    };
  }, [universe, maps]);

  if (hidden) return null;
  return (
    <section className={cn("min-w-0", className)} aria-label="Market map">
      <div className="flex flex-col gap-3 mb-3 md:flex-row md:items-center md:justify-between md:gap-4">
        <h2 className="font-display text-xl font-semibold tracking-tight">Market map</h2>
        <Segmented
          look="solid"
          fill="phone"
          label="Index"
          value={universe}
          onChange={(u) => {
            track("map-universe", { universe: u });
            setUniverse(u);
          }}
          options={UNIVERSES}
        />
      </div>
      {data ? (
        <>
          {/* Keyed by index, so a switch starts with every sector closed. */}
          <Treemap key={`map-${universe}`} sectors={data.sectors} />
          {look === "a" ? (
            <ZoomMap key={`zoom-${universe}`} sectors={data.sectors} />
          ) : look === "b" ? (
            <GridMap key={`grid-${universe}`} sectors={data.sectors} />
          ) : look === "c" ? (
            <BarsMap key={`bars-${universe}`} sectors={data.sectors} />
          ) : (
            <SectorList key={`list-${universe}`} sectors={data.sectors} />
          )}
        </>
      ) : (
        <>
          <div aria-hidden className="hidden md:block animate-pulse rounded-2xl bg-muted" style={{ height: MAP_H }} />
          <SectorListSkeleton />
        </>
      )}
    </section>
  );
}
