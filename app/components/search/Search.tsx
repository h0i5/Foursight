"use client";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { track } from "@/app/lib/analytics";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search as SearchIcon, X } from "lucide-react";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { getMovers, type Mover } from "@/app/lib/api";
import { clearRecentSearches, rememberSearch, recentSearches, searchStocks } from "@/app/lib/search";
import { cn } from "@/app/lib/utils";
import { haptic } from "@/app/lib/haptics";
import { isPhone, useSheetMotion } from "@/app/components/ds/sheet-motion";
import { Kbd } from "@/app/components/ds/Kbd";
import { useAutoHeight } from "@/app/components/ds/AutoHeight";

// From 640px up search is a box over the page whose height follows the results; on phones
// it fills the screen, so its height never changes.
const wide = () => window.matchMedia("(min-width: 640px)").matches;
const onWide = (cb: () => void) => {
  const m = window.matchMedia("(min-width: 640px)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

// Top movers for the empty state, kept for a minute so reopening search doesn't refetch.
let moversCache: { at: number; list: Mover[] } | null = null;
async function loadMovers(): Promise<Mover[]> {
  if (moversCache && Date.now() - moversCache.at < 60_000) return moversCache.list;
  const m = await getMovers(5);
  const list = [...m.gainers.slice(0, 3), ...m.losers.slice(0, 3)];
  moversCache = { at: Date.now(), list };
  return list;
}

/** Starts loading today's movers before search opens. */
export function warmSearch() {
  loadMovers().catch(() => {});
}

type Row = { symbol: string; name?: string; mover?: Mover };

/**
 * The search itself: a field, then matches as you type. Before anything is typed it shows
 * this device's recent searches and today's top movers. Arrow keys move through the rows,
 * Enter opens the highlighted one, Escape closes. Opening a stock replaces /search in the
 * history, so Back from the stock goes to where search was opened.
 */
export function SearchPanel({ initial = "", onClose, variant }: { initial?: string; onClose: () => void; variant: "overlay" | "page" }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [movers, setMovers] = useState<Mover[] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRecent(recentSearches());
    loadMovers().then(setMovers).catch(() => setMovers([]));
    input.current?.focus({ preventScroll: true });
  }, []);

  const results = useMemo(() => searchStocks(q), [q]);
  const typing = q.trim().length > 0;
  const rows: Row[] = typing
    ? results
    : [...recent.map((symbol) => ({ symbol })), ...(movers ?? []).filter((m) => !recent.includes(m.symbol)).map((m) => ({ symbol: m.symbol, name: m.name, mover: m }))];

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    list.current?.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  /** Which list a pick came from: typed results, recent searches or today's movers. */
  const picked = (r: Row, i: number) =>
    track("search-pick", { from: typing ? "results" : r.mover ? "movers" : "recent", position: i + 1 });

  const open = (symbol: string) => {
    rememberSearch(symbol);
    router.replace(`/stocks/${encodeURIComponent(symbol)}`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!rows.length) return;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a + step + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const r = rows[active];
      if (r) {
        picked(r, active);
        open(r.symbol);
      }
    } else if (e.key === "Escape" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault();
      onClose();
    }
  };

  const row = (r: Row, i: number) => (
    <StockRow
      key={r.symbol}
      id={`search-row-${i}`}
      data-row={i}
      role="option"
      aria-selected={i === active}
      symbol={r.symbol}
      name={r.name}
      {...(r.mover ? { ltp: r.mover.ltp, change: r.mover.change, changePct: r.mover.changePct } : { right: <span /> })}
      replace
      onClick={() => {
        picked(r, i);
        rememberSearch(r.symbol);
      }}
      onMouseMove={() => i !== active && setActive(i)}
      className={cn("mx-0 px-3", i === active ? "bg-muted" : "hover:bg-transparent")}
    />
  );

  // The first heading sits closer to the field; the list's own top inset makes up the rest.
  const heading = "px-3 pt-4 pb-1 first:pt-2 text-sm font-medium text-muted-foreground";
  const isWide = useSyncExternalStore(onWide, wide, () => false);
  const { inner: growRef, style: growStyle } = useAutoHeight(variant !== "overlay" || !isWide);

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className={cn("flex items-center gap-3 shrink-0", variant === "overlay" ? "touch-none sm:touch-auto px-4 sm:px-5 h-14 sm:h-16 sm:border-b sm:border-border" : "h-14 rounded-full bg-muted px-5")}>
        <SearchIcon className="h-5 w-5 text-muted-foreground shrink-0" strokeWidth={2} />
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKey}
          placeholder="Search stocks, like Infosys or TCS"
          aria-label="Search stocks"
          role="combobox"
          aria-expanded={rows.length > 0}
          aria-controls="search-list"
          aria-activedescendant={rows.length ? `search-row-${active}` : undefined}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="go"
          className="flex-1 min-w-0 bg-transparent outline-none text-base sm:text-lg placeholder:text-muted-foreground"
        />
        {q && (
          <button type="button" onClick={() => (setQ(""), input.current?.focus())} aria-label="Clear" className="hit h-8 w-8 grid place-items-center rounded-full text-muted-foreground hover:text-foreground">
            <X className="h-[18px] w-[18px]" />
          </button>
        )}
        {variant === "overlay" && (
          <button type="button" onClick={onClose} className="hit sm:hidden text-sm font-semibold text-brand pl-1">
            Cancel
          </button>
        )}
        {variant === "overlay" && <Kbd className="hidden sm:inline-grid">Esc</Kbd>}
      </div>

      <div
        ref={list}
        id="search-list"
        role="listbox"
        aria-label={typing ? "Matching stocks" : "Recent searches and top movers"}
        style={growStyle}
        className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", growStyle && "basis-auto grow-0", variant !== "overlay" && "mt-4")}
      >
        {/* In the box the rows sit 8px in from the divider, the sides and the bottom, and their
            highlight rounds at the box's 28px less that 8px, so the corners run parallel. */}
        <div ref={growRef} className={cn(variant === "overlay" && "px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:pb-2 sm:[--row-radius:20px]")}>
        {typing ? (
          results.length ? (
            results.map(row)
          ) : (
            <p className="px-3 py-10 text-center text-muted-foreground">
              No stocks match &ldquo;{q.trim()}&rdquo;
            </p>
          )
        ) : (
          <>
            {recent.length > 0 && (
              <>
                <div className={cn(heading, "flex items-center justify-between")}>
                  <span>Recent</span>
                  <button
                    type="button"
                    onClick={() => (clearRecentSearches(), setRecent([]), input.current?.focus())}
                    className="hit text-sm font-medium text-muted-foreground hover:text-foreground"
                  >
                    Clear
                  </button>
                </div>
                {rows.slice(0, recent.length).map(row)}
              </>
            )}
            <div className={cn(heading, "flex items-center justify-between")}>
              <span>Top movers today</span>
              <Link href="/stocks" onClick={() => track("cta-click", { place: "search", target: "explore" })} className="hit text-sm font-medium text-muted-foreground hover:text-foreground">
                Explore all stocks
              </Link>
            </div>
            {movers === null ? (
              <RowSkeleton rows={4} />
            ) : movers.length ? (
              rows.slice(recent.length).map((r, i) => row(r, i + recent.length))
            ) : (
              <p className="px-3 py-4 text-muted-foreground">Nothing yet today.</p>
            )}
          </>
        )}
        </div>
      </div>
    </div>
  );
}

/**
 * Search over the current page. On phones, a full-screen sheet that slides up; drag the
 * handle or the top bar down, tap Cancel, or use the back gesture to close it. On larger
 * screens, a centred box over a dimmed page; Escape, ⌘K or a click outside closes it.
 * It lives at /search, so closing is going back, once the close has played out.
 */
export function SearchOverlay({ initial, shut, onHidden }: { initial?: string; shut?: boolean; onHidden?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const motion = useSheetMotion({ open, panel, scrim, onHidden: onHidden ?? (() => router.back()), scale: 0.98 });
  const close = () => setOpen(false);
  // Closed from outside, by the back button.
  useEffect(() => {
    if (shut) setOpen(false);
  }, [shut]);

  useEffect(() => {
    const html = document.documentElement;
    const prev = [document.body.style.overflow, html.style.overflow];
    document.body.style.overflow = html.style.overflow = "hidden";
    return () => {
      [document.body.style.overflow, html.style.overflow] = prev;
    };
  }, []);

  // Drag the top of the sheet down to dismiss it, like the other sheets.
  const drag = useRef<{ id: number; y0: number; y: number; t: number; v: number; on: boolean } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if (!open || !isPhone() || e.button !== 0) return;
    // The list scrolls; the handle and the bar around the field drag.
    if ((e.target as HTMLElement).closest("input,button,#search-list")) return;
    drag.current = { id: e.pointerId, y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0, on: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = Math.max(0, e.clientY - d.y0);
    if (!d.on) {
      if (dy < 6) return;
      d.on = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    const dt = e.timeStamp - d.t;
    if (dt > 0) d.v = 0.7 * ((e.clientY - d.y) / dt) + 0.3 * d.v;
    d.y = e.clientY;
    d.t = e.timeStamp;
    motion.follow(dy);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.on) return;
    const dy = e.clientY - d.y0;
    const dismiss = e.type === "pointerup" && (dy > panel.current!.offsetHeight * 0.25 || (d.v > 0.5 && dy > 24));
    haptic(dismiss ? "snap" : "tick");
    motion.release(dismiss, d.v);
    if (dismiss) close();
  };

  return (
    <div className={cn("fixed inset-0 z-[60] flex sm:items-start justify-center sm:pt-[12vh] sm:px-4", !open && "pointer-events-none")}>
      <div ref={scrim} onClick={close} className="absolute inset-0 bg-black/50" />
      <div
        ref={panel}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="dialog"
        aria-modal="true"
        aria-label="Search stocks"
        className={cn(
          "relative w-full h-[100dvh] sm:h-auto sm:max-h-[min(560px,76vh)] sm:max-w-xl flex flex-col bg-background will-change-transform",
          "pt-[env(safe-area-inset-top)] sm:pt-0 sm:rounded-[28px] sm:shadow-2xl sm:ring-1 sm:ring-border"
        )}
      >
        <div className="sm:hidden touch-none shrink-0">
          <div className="grid place-items-center h-6 pt-2">
            <span className="h-[5px] w-10 rounded-full bg-muted-foreground/30" />
          </div>
        </div>
        <SearchPanel initial={initial} onClose={close} variant="overlay" />
      </div>
    </div>
  );
}

/** /search opened directly, as its own page. */
export function SearchPage({ initial }: { initial?: string }) {
  const router = useRouter();
  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight mb-6">Search</h1>
      <SearchPanel initial={initial} variant="page" onClose={() => (history.length > 1 ? router.back() : router.push("/"))} />
    </div>
  );
}
