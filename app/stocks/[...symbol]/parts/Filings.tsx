"use client";
import { useEffect, useState } from "react";
import { track } from "@/app/lib/analytics";
import {
  ArrowUpRight,
  BadgeCheck,
  ChevronRight,
  Briefcase,
  ChartColumn,
  ChartPie,
  Coins,
  FileText,
  Layers,
  type LucideIcon,
  MessageCircleQuestion,
  Mic,
  Newspaper,
  Presentation,
  RefreshCcw,
  ShieldCheck,
  UserRound,
  Users,
  Vote,
} from "lucide-react";
import { getFilings, type Filing } from "@/app/lib/api";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import { cn } from "@/app/lib/utils";
import { drawPage, openFiling, pageText } from "@/app/lib/pdf";
import { FilingViewer, pagesLabel } from "./FilingViewer";

/** How many filings the tab asks for (the server's most). */
export const FILINGS_LIMIT = 20;

type State = { available: boolean; filings: Filing[] } | null;

/** A stock's filings, fetched once per symbol. `wanted` false waits (a tab not opened yet). */
export function useFilings(symbol: string, wanted = true, limit = FILINGS_LIMIT) {
  const [state, setState] = useState<State>(null);
  useEffect(() => {
    if (!wanted || !symbol) return;
    let live = true;
    getFilings(symbol, limit)
      .then((d) => live && setState(d))
      .catch(() => {
        track("filings-error");
        if (live) setState({ available: false, filings: [] });
      });
    return () => {
      live = false;
    };
  }, [symbol, wanted, limit]);
  return state;
}

const IST = "Asia/Kolkata";
const istDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: IST });
const istYear = (d: Date) => d.toLocaleDateString("en-IN", { timeZone: IST, year: "numeric" });

/** "Today, 6:30 PM", "Yesterday", "10 Dec", or "10 Dec 2025" for another year. */
export function filedWhen(iso: string, now = new Date()) {
  const t = new Date(iso);
  if (istDay(t) === istDay(now)) return `Today, ${t.toLocaleTimeString("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit" }).toUpperCase()}`;
  if (istDay(t) === istDay(new Date(now.getTime() - 86_400_000))) return "Yesterday";
  return t.toLocaleDateString("en-GB", { timeZone: IST, day: "numeric", month: "short", ...(istYear(t) === istYear(now) ? {} : { year: "numeric" }) });
}

/** The month a filing falls in, as its group's heading: "December", or "December 2025" for another year. */
function monthOf(iso: string, now = new Date()) {
  const t = new Date(iso);
  return t.toLocaleDateString("en-GB", { timeZone: IST, month: "long", ...(istYear(t) === istYear(now) ? {} : { year: "numeric" }) });
}

/** One icon per kind of filing (the labels the server gives), so a list reads at a glance.
 *  The only place these icons are chosen, so a new icon set means changing this map. */
const ICONS: Record<string, LucideIcon> = {
  Results: ChartColumn,
  "Board meeting": Users,
  "Board meeting outcome": Users,
  "Investor call": Mic,
  "Investor presentation": Presentation,
  "Management change": UserRound,
  Dividend: Coins,
  "Press release": Newspaper,
  "Shareholder meeting": Vote,
  "Credit rating": ShieldCheck,
  Acquisition: Briefcase,
  "Order win": BadgeCheck,
  "Employee shares": Layers,
  Allotment: Layers,
  Buyback: RefreshCcw,
  Clarification: MessageCircleQuestion,
  "Shareholding disclosure": ChartPie,
};

/** The kind of filing as an icon on a round tile. */
function KindIcon({ f }: { f: Filing }) {
  const Icon = ICONS[f.category] ?? FileText;
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted">
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </span>
  );
}

const meta = (f: Filing) => [filedWhen(f.time), f.size].filter(Boolean).join(" · ");

/* ─── Previews: the top of a filing's first real page, like a file manager ─── */

// Many filings open with a covering letter to the exchanges ("Please find attached a media
// release..."). When page one only covers a document attached after it, the preview shows
// page two, where that document starts. A letter that is itself the filing keeps page one.
const COVER = /\b(please\s+find\s+(attached|enclosed)|(attached|enclosed|sending|submitting|enclosing)\s+here\s*with|we\s+(enclose|attach)|is\s+(attached|enclosed))\b/i;

// Signed filings often need most of the file to draw page one, so previews fetch it in
// 256 KB pieces (a few requests) rather than 64 KB ones (dozens, one after another).
const PREVIEW_CHUNK = 262144;

// Drawn previews are kept in the browser, so a filing seen once shows at once after that.
const STORE = "filing-previews-v2";
const KEEP = 60;
const keyUrl = (key: string) => `/__filing-preview/${encodeURIComponent(key)}`;

async function stored(key: string): Promise<Preview | null> {
  try {
    const res = await (await caches.open(STORE)).match(keyUrl(key));
    if (!res) return null;
    return { src: URL.createObjectURL(await res.blob()), pages: Number(res.headers.get("x-pages")) || 0 };
  } catch {
    return null;
  }
}

async function store(key: string, src: string, pages: number) {
  try {
    const c = await caches.open(STORE);
    const blob = await (await fetch(src)).blob();
    await c.put(keyUrl(key), new Response(blob, { headers: { "content-type": blob.type, "x-pages": String(pages) } }));
    const keys = await c.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) await c.delete(k);
  } catch {}
}

type Preview = { src: string; pages: number };
const previews = new Map<string, Promise<Preview>>();
function previewOf(url: string, width: number) {
  const key = `${url}@${width}`;
  if (!previews.has(key))
    previews.set(
      key,
      (async () => {
        const kept = await stored(key);
        if (kept) return kept;
        const doc = await openFiling(url, PREVIEW_CHUNK);
        try {
          let n = 1;
          if (doc.numPages > 1 && COVER.test(await pageText(doc, 1))) n = 2;
          const { src } = await drawPage(doc, n, width);
          void store(key, src, doc.numPages);
          return { src, pages: doc.numPages };
        } finally {
          doc.destroy();
        }
      })(),
    );
  const p = previews.get(key)!;
  p.catch(() => previews.delete(key));
  return p;
}

function usePreview(url: string | null, width: number) {
  const [p, setP] = useState<Preview | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!url) return;
    let live = true;
    previewOf(url, width)
      .then((r) => live && setP(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [url, width]);
  return { p, failed, loading: !!url && !p && !failed };
}

/** One of the newest filings: a wide tile showing the top half of its page, then its kind and date. */
function PreviewTile({ f, onOpen }: { f: Filing; onOpen: (f: Filing) => void }) {
  const { p, failed, loading } = usePreview(f.url, 420);
  const Icon = ICONS[f.category] ?? FileText;
  const inner = (
    <>
      <span className="well relative block aspect-[16/9] overflow-hidden rounded-2xl bg-muted transition-colors group-hover:bg-foreground/[0.07]">
        {f.url && !failed ? (
          <span className="absolute left-1/2 top-[9%] w-[76%] -translate-x-1/2">
            {p ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={p.src}
                alt=""
                className="w-full rounded-t-[4px] bg-white shadow-[0_1px_2px_rgb(0_0_0/0.12),0_4px_12px_-4px_rgb(0_0_0/0.18)] dark:brightness-[0.9]"
              />
            ) : (
              <span className={cn("block aspect-[1/1.414] rounded-t-[4px] bg-white/90 dark:bg-white/10", loading && "animate-pulse")} />
            )}
          </span>
        ) : (
          <span className="absolute inset-0 grid place-items-center">
            <Icon className="h-7 w-7 text-muted-foreground" strokeWidth={1.5} />
          </span>
        )}
        {p && (
          <span className="absolute bottom-2 right-2 rounded-full bg-background/90 px-2 py-0.5 text-xs font-medium text-muted-foreground backdrop-blur">
            {pagesLabel(p.pages)}
          </span>
        )}
      </span>
      <span className="mt-2.5 block truncate text-[15px] font-semibold">{f.category}</span>
      <span className="block truncate text-sm text-muted-foreground">{meta(f)}</span>
    </>
  );
  return f.url ? (
    <button onClick={() => onOpen(f)} data-preview-loading={loading ? "" : undefined} className="group min-w-0 text-left">
      {inner}
    </button>
  ) : (
    <div className="min-w-0">{inner}</div>
  );
}

/** An older filing: its kind, date and size. Opens the viewer. */
function FilingRow({ f, onOpen }: { f: Filing; onOpen: (f: Filing) => void }) {
  const body = (
    <>
      <KindIcon f={f} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{f.category}</span>
        <span className="block truncate text-sm text-muted-foreground">{meta(f)}</span>
      </span>
      {f.url && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />}
    </>
  );
  const cls = "flex w-full items-center gap-3 py-2.5 text-left row-bleed";
  return f.url ? (
    <button onClick={() => onOpen(f)} className={cn(cls, "row-hover")}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function FilingSkeleton() {
  return (
    <div aria-hidden className="flex items-center gap-3 py-2.5">
      <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-muted" />
      <div className="min-w-0 flex-1">
        <SkeletonText className="font-semibold" bar="w-28" />
        <SkeletonText className="text-sm" bar="w-20" />
      </div>
    </div>
  );
}

const MONTH = "pb-1 text-sm font-medium text-muted-foreground";
/** How many of the newest filings show as previews. */
const PREVIEWS = 3;

/** The newest filings as previews, the rest as a list grouped by month, and the viewer. */
export function FilingsList({ state, symbol }: { state: State; symbol: string }) {
  const [open, setOpen] = useState<Filing | null>(null);
  // The filing in the viewer, kept while the viewer's close plays out.
  const [shown, setShown] = useState<Filing | null>(null);
  const show = (f: Filing) => {
    track("filing-click");
    setOpen(f);
    setShown(f);
  };

  if (!state) {
    return (
      <div>
        <div className="grid grid-cols-1 gap-x-3 gap-y-5 pt-1 sm:grid-cols-3">
          {Array.from({ length: PREVIEWS }, (_, i) => (
            <div key={i} aria-hidden className={cn(i > 0 && "hidden sm:block")}>
              <span className="block aspect-[16/9] animate-pulse rounded-2xl bg-muted" />
              <SkeletonText className="mt-2.5 text-[15px] font-semibold" bar="w-28" />
              <SkeletonText className="text-sm" bar="w-20" />
            </div>
          ))}
        </div>
        <div className="pt-10">
          {Array.from({ length: 3 }, (_, i) => (
            <FilingSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }
  if (!state.available) return <p className="py-6 text-muted-foreground">Filings aren&apos;t loading right now.</p>;
  if (state.filings.length === 0) return <p className="py-6 text-muted-foreground">No filings in the past four months.</p>;

  const newest = state.filings.slice(0, PREVIEWS);
  const groups: { month: string; rows: Filing[] }[] = [];
  for (const f of state.filings.slice(PREVIEWS)) {
    const month = monthOf(f.time);
    if (groups.at(-1)?.month === month) groups.at(-1)!.rows.push(f);
    else groups.push({ month, rows: [f] });
  }
  return (
    <div>
      <div className="grid grid-cols-1 gap-x-3 gap-y-5 pt-1 sm:grid-cols-3">
        {newest.map((f) => (
          <PreviewTile key={f.id} f={f} onOpen={show} />
        ))}
      </div>
      {groups.length > 0 && <h3 className="pb-1 pt-10 text-[17px] font-semibold">Earlier</h3>}
      {groups.map((g) => (
        <section key={g.month} aria-label={g.month} className="pt-4 first:pt-1">
          <h3 className={MONTH}>{g.month}</h3>
          {g.rows.map((f) => (
            <FilingRow key={f.id} f={f} onOpen={show} />
          ))}
        </section>
      ))}
      <a
        href={`https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(symbol)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        All filings on NSE <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
      </a>
      {shown && <FilingViewer f={shown} symbol={symbol} open={!!open} onClose={() => setOpen(null)} onHidden={() => setShown(null)} />}
    </div>
  );
}
