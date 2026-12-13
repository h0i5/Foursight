"use client";
// PREVIEW ONLY (readme-shots/filing-previews): three ways to show recent filings as previews,
// and an in-app reader. Never merge.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Copy, FileText, Minus, Pause, Play, Plus, Share, X } from "lucide-react";
import { appNamed } from "@/app/lib/agent/apps";
import { AppMark } from "@/app/components/agents/AppTile";
import type { Filing } from "@/app/lib/api";
import { API_URL } from "@/app/lib/api";
import { cn } from "@/app/lib/utils";
import { ICONS, filedWhen, monthOf } from "./Filings";

export type Brief = Filing & { brief?: string | null; audio?: string | null; size?: string | null; pages?: number | null };
type State = { available: boolean; filings: Brief[] } | null;

const MOCK_ORIGIN = API_URL.replace(/\/api\/v[12]\/?$/, "");
const viaMock = (u: string) => `${MOCK_ORIGIN}/mock/pdf?u=${encodeURIComponent(u)}`;
const MONTH = "pb-1 text-sm font-medium text-muted-foreground";

/* ─── pdf.js, loaded only when a document is opened ─────────────────── */

const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let lib: Promise<any> | null = null;
function pdfjs() {
  lib ??= (new Function("u", "return import(u)")(`${PDFJS}/pdf.min.mjs`) as Promise<{ GlobalWorkerOptions: { workerSrc: string } }>).then((m) => {
    m.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.mjs`;
    return m;
  });
  return lib;
}

/** Pages of a filing's PDF as images, rendered in the browser. */
function usePages(url: string | null, max: number, width: number) {
  const [pages, setPages] = useState<string[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!url) return;
    let live = true;
    (async () => {
      try {
        const m = await pdfjs();
        const doc = await m.getDocument({ url: viaMock(url), disableAutoFetch: true, disableStream: true, rangeChunkSize: 65536 }).promise;
        if (!live) return;
        setTotal(doc.numPages);
        const out: string[] = [];
        for (let i = 1; i <= Math.min(doc.numPages, max); i++) {
          const page = await doc.getPage(i);
          const base = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: (width * 2) / base.width });
          const c = document.createElement("canvas");
          c.width = vp.width;
          c.height = vp.height;
          await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
          out.push(c.toDataURL("image/jpeg", 0.85));
          if (live) setPages([...out]);
        }
      } catch (e) {
        console.log("pdf failed", url, e);
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [url, max, width]);
  return { pages, total, failed, done: failed || (pages !== null && total !== null && pages.length >= Math.min(total, max)) };
}

/* ─── Shared bits ───────────────────────────────────────────────────── */

function Tile({ f, size = 40 }: { f: Filing; size?: number }) {
  const Icon = ICONS[f.category] ?? FileText;
  return (
    <span className="shrink-0 grid place-items-center rounded-full bg-muted" style={{ width: size, height: size }}>
      <Icon className={size > 32 ? "h-[18px] w-[18px]" : "h-4 w-4"} strokeWidth={1.75} />
    </span>
  );
}

/** Today's plain row, opening the reader in place of a new tab. */
function Row({ f, onOpen }: { f: Brief; onOpen: (f: Brief) => void }) {
  return (
    <button onClick={() => onOpen(f)} className="w-full text-left flex gap-3 py-3 row-bleed row-hover">
      <span className="mt-0.5">
        <Tile f={f} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3">
          <span className="font-semibold truncate">{f.category}</span>
          <span className="ml-auto shrink-0 text-sm text-muted-foreground">{filedWhen(f.time)}</span>
        </div>
        {f.summary && <p className="mt-0.5 text-sm text-muted-foreground leading-snug line-clamp-2">{f.summary}</p>}
      </div>
    </button>
  );
}

function Earlier({ rows, onOpen, heading }: { rows: Brief[]; onOpen: (f: Brief) => void; heading?: boolean }) {
  const groups: { month: string; rows: Brief[] }[] = [];
  for (const f of rows) {
    const month = monthOf(f.time);
    if (groups.at(-1)?.month === month) groups.at(-1)!.rows.push(f);
    else groups.push({ month, rows: [f] });
  }
  return (
    <div>
      {heading && <h3 className="text-[17px] font-semibold pt-8 pb-1">Earlier</h3>}
      {groups.map((g) => (
        <section key={g.month} aria-label={g.month} className="pt-5 first:pt-1">
          <h3 className={MONTH}>{g.month}</h3>
          {g.rows.map((f) => (
            <Row key={f.id} f={f} onOpen={onOpen} />
          ))}
        </section>
      ))}
    </div>
  );
}

/* ─── A: stacked briefs ─────────────────────────────────────────────── */

function BriefCard({ f, onOpen }: { f: Brief; onOpen: (f: Brief) => void }) {
  return (
    <button onClick={() => onOpen(f)} className="depth-card w-full text-left rounded-[20px] border border-border p-4 active:scale-[0.99] transition-transform">
      <div className="flex items-center gap-2.5">
        <Tile f={f} size={32} />
        <span className="text-sm font-medium">{f.category}</span>
        <span className="ml-auto text-sm text-muted-foreground">{filedWhen(f.time)}</span>
      </div>
      <p className="mt-3 font-semibold leading-snug line-clamp-2">{f.summary}</p>
      <p className="mt-1.5 text-[15px] text-muted-foreground leading-relaxed line-clamp-4">{f.brief}</p>
      <div className="mt-3 flex items-center gap-1 text-sm font-medium">
        Read <ChevronRight className="h-4 w-4" strokeWidth={2} />
        {f.size && <span className="ml-auto font-normal text-muted-foreground">PDF · {f.size}</span>}
      </div>
    </button>
  );
}

function OptionA({ recent, rest, onOpen }: { recent: Brief[]; rest: Brief[]; onOpen: (f: Brief) => void }) {
  return (
    <div>
      <div className="flex flex-col gap-3 pt-1">
        {recent.map((f) => (
          <BriefCard key={f.id} f={f} onOpen={onOpen} />
        ))}
      </div>
      <Earlier rows={rest} onOpen={onOpen} heading />
    </div>
  );
}

/* ─── B: carousel with the first page ───────────────────────────────── */

function PageCard({ f, onOpen }: { f: Brief; onOpen: (f: Brief) => void }) {
  const { pages, failed, done } = usePages(f.url, 1, 260);
  return (
    <button
      onClick={() => onOpen(f)}
      data-pdf-done={done ? "" : undefined}
      className="depth-card snap-start shrink-0 w-[78%] sm:w-[300px] text-left rounded-[20px] border border-border overflow-hidden"
    >
      <div className="relative h-[180px] bg-muted overflow-hidden">
        {pages?.[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pages[0]} alt="" className="absolute left-1/2 top-3 w-[82%] -translate-x-1/2 rounded-md shadow-md bg-white" />
        ) : (
          <div className={cn("absolute inset-x-6 top-4 bottom-0 rounded-t-md bg-white/90 dark:bg-white/80", !failed && "animate-pulse")} />
        )}
        <span className="absolute left-3 bottom-3 rounded-full bg-background/90 backdrop-blur px-2.5 py-1 text-xs font-medium">{f.category}</span>
      </div>
      <div className="p-4">
        <p className="font-semibold leading-snug line-clamp-2">{f.summary}</p>
        <p className="mt-1 text-sm text-muted-foreground leading-snug line-clamp-3">{f.brief}</p>
        <p className="mt-3 text-sm text-muted-foreground">{filedWhen(f.time)}</p>
      </div>
    </button>
  );
}

function OptionB({ recent, rest, onOpen }: { recent: Brief[]; rest: Brief[]; onOpen: (f: Brief) => void }) {
  return (
    <div>
      <div className="-mx-4 sm:mx-0 px-4 sm:px-0 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 pt-1 [scrollbar-width:none]">
        {recent.map((f) => (
          <PageCard key={f.id} f={f} onOpen={onOpen} />
        ))}
      </div>
      <Earlier rows={rest} onOpen={onOpen} heading />
    </div>
  );
}

/* ─── C: one list, recent rows open up ──────────────────────────────── */

function OptionC({ all, onOpen }: { all: Brief[]; onOpen: (f: Brief) => void }) {
  const groups: { month: string; rows: Brief[] }[] = [];
  for (const f of all) {
    const month = monthOf(f.time);
    if (groups.at(-1)?.month === month) groups.at(-1)!.rows.push(f);
    else groups.push({ month, rows: [f] });
  }
  return (
    <div>
      {groups.map((g) => (
        <section key={g.month} aria-label={g.month} className="pt-5 first:pt-1">
          <h3 className={MONTH}>{g.month}</h3>
          {g.rows.map((f) =>
            f.brief ? (
              <button key={f.id} onClick={() => onOpen(f)} className="w-full text-left flex gap-3 py-3 row-bleed row-hover">
                <span className="mt-0.5">
                  <Tile f={f} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-3">
                    <span className="font-semibold truncate">{f.category}</span>
                    <span className="ml-auto shrink-0 text-sm text-muted-foreground">{filedWhen(f.time)}</span>
                  </div>
                  <p className="mt-0.5 text-[15px] font-medium leading-snug line-clamp-2">{f.summary}</p>
                  <p className="mt-1.5 pl-3 border-l-2 border-brand/60 text-sm text-muted-foreground leading-relaxed line-clamp-4">{f.brief}</p>
                </div>
              </button>
            ) : (
              <Row key={f.id} f={f} onOpen={onOpen} />
            ),
          )}
        </section>
      ))}
    </div>
  );
}


/* ─── File previews: one page per filing, like a file manager ───────── */

// One PDF at a time, so a grid of previews doesn't open twenty downloads at once.
let queue: Promise<unknown> = Promise.resolve();
const inTurn = <T,>(job: () => Promise<T>) => {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
};

// Many filings open with a covering letter to the exchanges ("Please find attached a media
// release..."). When page one only covers a document attached after it, the preview shows page
// two, where that document starts. A letter that is itself the filing keeps page one.
const COVER = /\b(please\s+find\s+(attached|enclosed)|(attached|enclosed)\s+here\s*with|we\s+(enclose|attach)|is\s+(attached|enclosed))\b/i;

const thumbs = new Map<string, Promise<{ src: string; pages: number; page: number }>>();
function thumbOf(url: string, width: number) {
  if (!thumbs.has(url))
    thumbs.set(
      url,
      inTurn(async () => {
        const m = await pdfjs();
        // Range requests: only the start of the file and the pages drawn are downloaded.
        const doc = await m.getDocument({ url: viaMock(url), disableAutoFetch: true, disableStream: true, rangeChunkSize: 65536 }).promise;
        let n = 1;
        if (doc.numPages > 1) {
          const text = (await (await doc.getPage(1)).getTextContent()).items.map((i: { str?: string }) => i.str ?? "").join(" ");
          if (COVER.test(text)) n = 2;
        }
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: (width * 2) / base.width });
        const c = document.createElement("canvas");
        c.width = vp.width;
        c.height = vp.height;
        await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
        const pages = doc.numPages;
        doc.destroy();
        return { src: c.toDataURL("image/jpeg", 0.82), pages, page: n };
      }),
    );
  return thumbs.get(url)!;
}

function useThumb(url: string | null, width: number) {
  const [t, setT] = useState<{ src: string; pages: number } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!url) return;
    let live = true;
    thumbOf(url, width)
      .then((r) => live && setT(r))
      .catch((e) => {
        console.log("pdf failed", url, e);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [url, width]);
  return { t, failed, loading: !!url && !t && !failed };
}

const pagesLabel = (n?: number) => (n ? `${n} ${n === 1 ? "page" : "pages"}` : null);
const meta = (f: Brief) => [filedWhen(f.time), f.size].filter(Boolean).join(" · ");

/** The page itself, white like paper in both themes, on a sunk tile. */
function Paper({ src, loading, className }: { src?: string; loading: boolean; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={cn("bg-white rounded-[4px] shadow-[0_1px_2px_rgb(0_0_0/0.12),0_4px_12px_-4px_rgb(0_0_0/0.18)] dark:brightness-[0.9]", className)} />
  ) : (
    <span className={cn("block aspect-[1/1.414] rounded-[4px] bg-white/90 dark:bg-white/10", loading && "animate-pulse", className)} />
  );
}

function FileTile({ f, onOpen }: { f: Brief; onOpen: (f: Brief) => void }) {
  const { t, loading } = useThumb(f.url, 200);
  return (
    <button onClick={() => onOpen(f)} data-thumb-loading={loading ? "" : undefined} className="group text-left min-w-0">
      <span className="well relative block aspect-[4/5] rounded-2xl bg-muted overflow-hidden transition-colors group-hover:bg-foreground/[0.07]">
        <span className="absolute inset-0 grid place-items-center p-[13%] pb-[15%]">
          <Paper src={t?.src} loading={loading} className="w-full max-h-full object-contain object-top" />
        </span>
        {t && <span className="absolute right-2 bottom-2 rounded-full bg-background/90 backdrop-blur px-2 py-0.5 text-xs font-medium text-muted-foreground">{pagesLabel(t.pages)}</span>}
      </span>
      <span className="mt-2.5 block font-semibold text-[15px] truncate">{f.category}</span>
      <span className="block text-sm text-muted-foreground truncate">{meta(f)}</span>
    </button>
  );
}

/** A plain row with no filing text: kind, date and size. */
function FileRow({ f, onOpen, thumb }: { f: Brief; onOpen: (f: Brief) => void; thumb?: boolean }) {
  const { t, loading } = useThumb(thumb ? f.url : null, 64);
  return (
    <button onClick={() => onOpen(f)} data-thumb-loading={loading ? "" : undefined} className="w-full text-left flex items-center gap-3 py-2.5 row-bleed row-hover">
      {thumb ? (
        <span className="well shrink-0 grid place-items-center w-12 h-14 rounded-xl bg-muted p-1.5">
          <Paper src={t?.src} loading={loading} className="h-full w-auto max-w-full" />
        </span>
      ) : (
        <Tile f={f} />
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold truncate">{f.category}</span>
        <span className="block text-sm text-muted-foreground truncate">{[meta(f), pagesLabel(t?.pages)].filter(Boolean).join(" · ")}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
    </button>
  );
}

function byMonth(rows: Brief[]) {
  const groups: { month: string; rows: Brief[] }[] = [];
  for (const f of rows) {
    const month = monthOf(f.time);
    if (groups.at(-1)?.month === month) groups.at(-1)!.rows.push(f);
    else groups.push({ month, rows: [f] });
  }
  return groups;
}

const RECENT_DAYS = 30;
const RECENT_MAX = 6;

/* D: the newest as a grid of previews, the rest as a list. */
function OptionD({ all, onOpen }: { all: Brief[]; onOpen: (f: Brief) => void }) {
  const since = Date.now() - RECENT_DAYS * 86_400_000;
  const recent = all.filter((f) => Date.parse(f.time) >= since).slice(0, RECENT_MAX);
  const rest = all.slice(recent.length);
  return (
    <div data-pdf-done="">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-5 pt-1">
        {recent.map((f) => (
          <FileTile key={f.id} f={f} onOpen={onOpen} />
        ))}
      </div>
      {rest.length > 0 && (
        <>
          <h3 className="text-[17px] font-semibold pt-10 pb-1">Earlier</h3>
          {byMonth(rest).map((g) => (
            <section key={g.month} aria-label={g.month} className="pt-4 first:pt-1">
              <h3 className={MONTH}>{g.month}</h3>
              {g.rows.map((f) => (
                <FileRow key={f.id} f={f} onOpen={onOpen} />
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}

/* E: one list, every row with its page, like a file manager's list view. */
function OptionE({ all, onOpen }: { all: Brief[]; onOpen: (f: Brief) => void }) {
  return (
    <div data-pdf-done="">
      {byMonth(all).map((g) => (
        <section key={g.month} aria-label={g.month} className="pt-5 first:pt-1">
          <h3 className={MONTH}>{g.month}</h3>
          {g.rows.map((f) => (
            <FileRow key={f.id} f={f} onOpen={onOpen} thumb />
          ))}
        </section>
      ))}
    </div>
  );
}


/* F: the newest three as wide tiles showing the top half of their page, then the list. */
function WideTile({ f, onOpen }: { f: Brief; onOpen: (f: Brief) => void }) {
  const { t, loading } = useThumb(f.url, 360);
  return (
    <button onClick={() => onOpen(f)} data-thumb-loading={loading ? "" : undefined} className="group text-left min-w-0">
      <span className="well relative block aspect-[16/9] rounded-2xl bg-muted overflow-hidden transition-colors group-hover:bg-foreground/[0.07]">
        <span className="absolute left-1/2 top-[9%] w-[76%] -translate-x-1/2">
          <Paper src={t?.src} loading={loading} className="w-full rounded-b-none" />
        </span>
        {t && <span className="absolute right-2 bottom-2 rounded-full bg-background/90 backdrop-blur px-2 py-0.5 text-xs font-medium text-muted-foreground">{pagesLabel(t.pages)}</span>}
      </span>
      <span className="mt-2.5 block font-semibold text-[15px] truncate">{f.category}</span>
      <span className="block text-sm text-muted-foreground truncate">{meta(f)}</span>
    </button>
  );
}

function OptionF({ all, onOpen }: { all: Brief[]; onOpen: (f: Brief) => void }) {
  const recent = all.slice(0, 3);
  const rest = all.slice(3);
  return (
    <div data-pdf-done="">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3 gap-y-5 pt-1">
        {recent.map((f) => (
          <WideTile key={f.id} f={f} onOpen={onOpen} />
        ))}
      </div>
      {rest.length > 0 && (
        <>
          <h3 className="text-[17px] font-semibold pt-10 pb-1">Earlier</h3>
          {byMonth(rest).map((g) => (
            <section key={g.month} aria-label={g.month} className="pt-4 first:pt-1">
              <h3 className={MONTH}>{g.month}</h3>
              {g.rows.map((f) => (
                <FileRow key={f.id} f={f} onOpen={onOpen} />
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}

/* ─── Reader ────────────────────────────────────────────────────────── */

function Reader({ f, onClose, plain }: { f: Brief; onClose: () => void; plain?: boolean }) {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 768px)");
    setWide(q.matches);
  }, []);
  const { pages, total, failed, done } = usePages(f.url, 4, wide ? 520 : 360);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, []);

  const iconBtn = "hit h-11 w-11 grid place-items-center rounded-full active:bg-muted hover:bg-muted transition-colors";
  const body = (
    <div data-reader-scroll className="h-full overflow-y-auto overscroll-contain" data-pdf-done={done ? "" : undefined}>
      <div className="sticky top-0 z-10 h-14 px-2 flex items-center bg-background/90 backdrop-blur-xl">
        <button onClick={onClose} aria-label="Back" className={iconBtn}>
          {wide ? <X className="h-5 w-5" strokeWidth={1.75} /> : <ChevronLeft className="h-6 w-6" strokeWidth={2} />}
        </button>
        <div className="ml-auto flex items-center">
          <button aria-label="Share" className={iconBtn}>
            <Share className="h-5 w-5" strokeWidth={1.75} />
          </button>
          {f.url && (
            <a href={f.url} target="_blank" rel="noopener noreferrer" aria-label="Open on NSE" className={iconBtn}>
              <ArrowUpRight className="h-5 w-5" strokeWidth={1.75} />
            </a>
          )}
        </div>
      </div>

      <div className="px-4 sm:px-6 pb-16">
        {plain ? (
          <>
            <h2 className="mt-2 text-[22px] leading-tight font-semibold tracking-[-0.01em]">{f.category}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{[filedWhen(f.time), pagesLabel(total ?? undefined), f.size].filter(Boolean).join(" · ")}</p>
          </>
        ) : (
        <>
        <div className="mt-2 flex items-center gap-2.5 text-sm">
          <Tile f={f} size={32} />
          <span className="font-medium">{f.category}</span>
          <span className="text-muted-foreground">· {filedWhen(f.time)}</span>
        </div>
        <h2 className="mt-4 text-[22px] leading-tight font-semibold tracking-[-0.01em]">{f.summary}</h2>

        {f.brief && (
          <div className="well mt-5 rounded-2xl bg-muted/60 p-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">Summary by NSE</span>
              {f.audio && (
                <button
                  onClick={() => {
                    audio.current ??= new Audio(viaMock(f.audio!));
                    if (playing) audio.current.pause();
                    else audio.current.play().catch(() => {});
                    setPlaying(!playing);
                  }}
                  className="btn-raise ml-auto inline-flex items-center gap-1.5 rounded-full bg-background px-3 h-8 text-sm font-medium"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" fill="currentColor" /> : <Play className="h-3.5 w-3.5" fill="currentColor" />}
                  Listen
                </button>
              )}
            </div>
            <p className="mt-2 text-[15px] leading-relaxed">{f.brief}</p>
          </div>
        )}

        </>
        )}

        {!plain && <div className="mt-8 flex items-baseline justify-between">
          <h3 className="font-semibold">Document</h3>
          <span className="text-sm text-muted-foreground">
            {[total ? `${total} ${total === 1 ? "page" : "pages"}` : null, f.size].filter(Boolean).join(" · ")}
          </span>
        </div>}
        <div className={cn("flex flex-col gap-3", plain ? "mt-5" : "mt-3")}>
          {failed && <p className="text-sm text-muted-foreground">This document isn&apos;t loading right now.</p>}
          {!failed && !pages && <div className="aspect-[1/1.414] rounded-xl bg-muted animate-pulse" />}
          {pages?.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={`Page ${i + 1}`} className="w-full rounded-xl border border-border bg-white" />
          ))}
          {total && pages && total > pages.length && (
            <button className="btn-raise mt-1 h-11 rounded-full bg-background text-sm font-medium">Show {total - pages.length} more pages</button>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(
    wide ? (
      <div className="fixed inset-0 z-[60]">
        <div className="absolute inset-0 bg-black/30" onClick={onClose} />
        <div className="absolute right-0 top-0 h-full w-[600px] bg-background border-l border-border shadow-2xl">{body}</div>
      </div>
    ) : (
      <div className="fixed inset-0 z-[60] bg-background">{body}</div>
    ),
    document.body,
  );
}


/* ─── Viewer: the whole document, large, with zoom and Ask your AI ───── */

/** Every page of a filing, rendered as it nears the screen. */
function useDoc(url: string | null, renderW: number, want: number) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [doc, setDoc] = useState<any>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [aspect, setAspect] = useState(1.414);
  const [failed, setFailed] = useState(false);
  const done = useRef<string[]>([]);
  const running = useRef(false);
  const live = useRef(true);
  const wantRef = useRef(want);
  useEffect(() => {
    wantRef.current = want;
  }, [want]);
  useEffect(() => {
    live.current = true;
    if (!url) return;
    (async () => {
      try {
        const m = await pdfjs();
        const d = await m.getDocument({ url: viaMock(url), disableAutoFetch: true, disableStream: true, rangeChunkSize: 65536 }).promise;
        if (live.current) setDoc(d);
      } catch (e) {
        console.log("pdf failed", url, e);
        if (live.current) setFailed(true);
      }
    })();
    return () => {
      live.current = false;
    };
  }, [url]);
  useEffect(() => {
    if (!doc || running.current) return;
    running.current = true;
    (async () => {
      try {
        while (live.current && done.current.length < Math.min(wantRef.current, doc.numPages)) {
          const page = await doc.getPage(done.current.length + 1);
          const base = page.getViewport({ scale: 1 });
          if (done.current.length === 0) setAspect(base.height / base.width);
          const vp = page.getViewport({ scale: renderW / base.width });
          const c = document.createElement("canvas");
          c.width = vp.width;
          c.height = vp.height;
          await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
          done.current = [...done.current, c.toDataURL("image/jpeg", 0.86)];
          if (live.current) setPages(done.current);
        }
      } catch (e) {
        console.log("pdf failed", url, e);
      }
      running.current = false;
    })();
  }, [doc, want, renderW, url]);
  const total: number | null = doc?.numPages ?? null;
  return { pages, total, aspect, failed, ready: failed || (total !== null && pages.length >= Math.min(total, want)) };
}

const ZOOMS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];

/** What we hand an AI app: the filing's own PDF link and a plain ask. */
function promptFor(f: Brief, symbol: string) {
  const day = new Date(f.time).toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
  return [
    `I found this NSE filing from ${symbol} on Foursight. It was filed on ${day} as "${f.category}".`,
    "",
    `PDF: ${f.url}`,
    "",
    "Please read it and walk me through it in plain language:",
    "1. What it's about, in two or three sentences",
    "2. The key numbers, dates and decisions",
    "3. What it could mean for shareholders",
    "4. Anything unusual that's worth a closer look",
    "",
    "Keep it short, and tell me if you can't open the PDF.",
  ].join("\n");
}

const AI_APPS = [
  { name: "Claude", href: (q: string) => `https://claude.ai/new?q=${encodeURIComponent(q)}` },
  { name: "ChatGPT", href: (q: string) => `https://chatgpt.com/?q=${encodeURIComponent(q)}` },
  { name: "Gemini", href: () => "https://gemini.google.com/app" },
];

function AskAI({ f, wide, open, setOpen }: { f: Brief; wide: boolean; open: boolean; setOpen: (v: boolean) => void }) {
  const [copied, setCopied] = useState(false);
  const symbol = (typeof window !== "undefined" ? decodeURIComponent(window.location.pathname.split("/")[2] ?? "") : "").toUpperCase();
  const prompt = promptFor(f, symbol);
  const copy = () => navigator.clipboard?.writeText(prompt).catch(() => {});
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        data-ask-ai
        className="btn-raise inline-flex h-10 items-center gap-2 rounded-full bg-background pl-1.5 pr-4 text-sm font-medium"
      >
        <span className="flex">
          {AI_APPS.map((a, i) => (
            <span key={a.name} className={cn("grid size-7 place-items-center rounded-full bg-background ring-2 ring-background shadow-[0_0_0_1px_rgb(var(--foreground)/0.08)]", i > 0 && "-ml-2")}>
              <AppMark app={appNamed(a.name)!} size={14} />
            </span>
          ))}
        </span>
        {wide ? "Ask your AI" : "Ask AI"}
      </button>
      {open && (
        <div className="depth-card absolute right-0 top-12 z-20 w-60 rounded-2xl border border-border bg-background p-1.5 shadow-xl">
          {AI_APPS.map((a) => (
            <a
              key={a.name}
              href={a.href(prompt)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                copy();
                setOpen(false);
              }}
              className="flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium hover:bg-muted transition-colors"
            >
              <AppMark app={appNamed(a.name)!} size={18} />
              {a.name}
              <ArrowUpRight className="ml-auto h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            </a>
          ))}
          <div className="my-1 h-px bg-border" />
          <button
            onClick={() => {
              copy();
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium hover:bg-muted transition-colors"
          >
            {copied ? <Check className="h-[18px] w-[18px] text-brand" strokeWidth={2.25} /> : <Copy className="h-[18px] w-[18px] text-muted-foreground" strokeWidth={1.75} />}
            {copied ? "Copied" : "Copy prompt"}
          </button>
        </div>
      )}
    </div>
  );
}

function Viewer({ f, onClose, menu = false, startZoom = 1 }: { f: Brief; onClose: () => void; menu?: boolean; startZoom?: number }) {
  const [vw, setVw] = useState(0);
  useEffect(() => {
    const on = () => setVw(window.innerWidth);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const wide = vw >= 768;
  const fit = wide ? Math.min(840, vw - 200) : vw - 24;
  const [zoom, setZoom] = useState(startZoom);
  const [want, setWant] = useState(3);
  const [cur, setCur] = useState(1);
  const [ask, setAsk] = useState(menu);
  const { pages, total, aspect, failed, ready } = useDoc(vw ? f.url : null, wide ? 1800 : 1100, want);
  const scroller = useRef<HTMLDivElement | null>(null);
  const els = useRef<(HTMLDivElement | null)[]>([]);

  const step = (dir: 1 | -1) =>
    setZoom((z) => {
      const i = ZOOMS.findIndex((x) => x >= z - 0.001);
      return ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, (i < 0 ? ZOOMS.length - 1 : i) + dir))];
    });

  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key === "=" || e.key === "+" || e.key === "-") {
        e.preventDefault();
        step(e.key === "-" ? -1 : 1);
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      html.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A trackpad pinch arrives as a ctrl + wheel.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setZoom((z) => Math.min(2, Math.max(0.5, z * (1 - e.deltaY / 200))));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [vw]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const line = el.scrollTop + el.clientHeight / 3;
    let n = 1;
    els.current.forEach((p, i) => {
      if (p && p.offsetTop <= line) n = i + 1;
    });
    setCur(n);
    setWant((w) => Math.max(w, n + 2));
  };

  const iconBtn = "hit h-10 w-10 grid place-items-center rounded-full hover:bg-muted active:bg-muted transition-colors";
  const width = fit * zoom;
  const count = total ?? 1;
  const panel = (
    <div className="flex h-full flex-col">
      <div className="relative z-10 flex h-16 shrink-0 items-center gap-2 border-b border-border px-2 sm:px-3">
        <button onClick={onClose} aria-label="Close" className={iconBtn}>
          {wide ? <X className="h-5 w-5" strokeWidth={1.75} /> : <ChevronLeft className="h-6 w-6" strokeWidth={2} />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold leading-tight">{f.category}</div>
          <div className="truncate text-sm text-muted-foreground">{[filedWhen(f.time), pagesLabel(total ?? undefined), wide ? f.size : null].filter(Boolean).join(" · ")}</div>
        </div>
        <AskAI f={f} wide={wide} open={ask} setOpen={setAsk} />
        {f.url && (
          <a href={f.url} target="_blank" rel="noopener noreferrer" aria-label="Open on NSE" className={iconBtn}>
            <ArrowUpRight className="h-5 w-5" strokeWidth={1.75} />
          </a>
        )}
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        data-reader-scroll
        data-pdf-done={ready ? "" : undefined}
        className="relative flex-1 overflow-auto overscroll-contain bg-muted/70 dark:bg-black/30"
      >
        <div className="mx-auto flex flex-col gap-4 px-3 pt-4 pb-28 sm:pt-6" style={{ width: width + (wide ? 0 : 24), minWidth: "100%" }}>
          {failed && <p className="pt-10 text-center text-sm text-muted-foreground">This document isn&apos;t loading right now.</p>}
          {!failed &&
            Array.from({ length: count }, (_, i) => (
              <div
                key={i}
                ref={(el) => {
                  els.current[i] = el;
                }}
                className="mx-auto shrink-0 overflow-hidden rounded-md bg-white shadow-[0_1px_3px_rgb(0_0_0/0.12),0_8px_24px_-12px_rgb(0_0_0/0.25)] dark:brightness-[0.92]"
                style={{ width, height: width * aspect }}
              >
                {pages[i] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pages[i]} alt={`Page ${i + 1}`} className="h-full w-full" />
                ) : (
                  <div className="h-full w-full animate-pulse bg-black/[0.04]" />
                )}
              </div>
            ))}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center">
        <div className="depth-card pointer-events-auto flex h-11 items-center rounded-full border border-border bg-background/95 px-1.5 text-sm shadow-lg backdrop-blur">
          <span className="px-3 tabular-nums text-muted-foreground">
            {cur} / {total ?? "–"}
          </span>
          <span className="h-5 w-px bg-border" />
          <button onClick={() => step(-1)} aria-label="Zoom out" className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted">
            <Minus className="h-4 w-4" strokeWidth={2} />
          </button>
          <button onClick={() => setZoom(1)} className="w-12 text-center font-medium tabular-nums">
            {Math.round(zoom * 100)}%
          </button>
          <button onClick={() => step(1)} aria-label="Zoom in" className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted">
            <Plus className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );

  if (!vw) return null;
  return createPortal(
    wide ? (
      <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={f.category}>
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
        <div className="absolute inset-x-6 top-6 bottom-0 overflow-hidden rounded-t-[24px] bg-background shadow-2xl lg:inset-x-10 lg:top-8">{panel}</div>
      </div>
    ) : (
      <div className="fixed inset-0 z-[60] bg-background" role="dialog" aria-modal="true" aria-label={f.category}>
        <div className="relative h-full">{panel}</div>
      </div>
    ),
    document.body,
  );
}

/* ─── The tab ───────────────────────────────────────────────────────── */

export function FilingsMock({ state, variant, readId, view }: { state: State; variant: string; readId: string | null; view?: string | null }) {
  const [open, setOpen] = useState<Brief | null>(null);
  useEffect(() => {
    if (readId && state) setOpen(state.filings.find((f) => f.id === readId) ?? null);
  }, [readId, state]);
  if (!state) return <div className="h-96 rounded-2xl bg-muted animate-pulse" />;
  const recent = state.filings.filter((f) => f.brief);
  const rest = state.filings.filter((f) => !f.brief);
  return (
    <>
      {variant === "f" ? (
        <OptionF all={state.filings} onOpen={setOpen} />
      ) : variant === "d" ? (
        <OptionD all={state.filings} onOpen={setOpen} />
      ) : variant === "e" ? (
        <OptionE all={state.filings} onOpen={setOpen} />
      ) : variant === "b" ? (
        <OptionB recent={recent} rest={rest} onOpen={setOpen} />
      ) : variant === "c" ? (
        <OptionC all={state.filings} onOpen={setOpen} />
      ) : (
        <OptionA recent={recent} rest={rest} onOpen={setOpen} />
      )}
      {open &&
        (variant === "f" ? (
          <Viewer f={open} onClose={() => setOpen(null)} menu={view === "ai"} startZoom={view === "zoom" ? 1.5 : 1} />
        ) : (
          <Reader f={open} onClose={() => setOpen(null)} plain={variant === "d" || variant === "e"} />
        ))}
    </>
  );
}
