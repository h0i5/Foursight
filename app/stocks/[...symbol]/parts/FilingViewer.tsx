"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Check, ChevronLeft, Copy, Minus, Plus, X } from "lucide-react";
import type { Filing } from "@/app/lib/api";
import { appNamed, CHAT_LINKS } from "@/app/lib/agent/apps";
import { AppMark } from "@/app/components/agents/AppTile";
import { track } from "@/app/lib/analytics";
import { drawPage, openFiling, type PdfDoc } from "@/app/lib/pdf";
import { cn } from "@/app/lib/utils";
import { useSheetMotion } from "@/app/components/ds/sheet-motion";
import { filedWhen } from "./Filings";
import { Tooltip } from "@/app/components/ds/Tooltip";

export const pagesLabel = (n?: number | null) => (n ? `${n} ${n === 1 ? "page" : "pages"}` : null);

/** Every page of a filing, each drawn as it nears the screen. */
function useDoc(url: string | null, width: number, want: number) {
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [aspect, setAspect] = useState(1.414);
  const [failed, setFailed] = useState(false);
  const drawn = useRef<string[]>([]);
  const running = useRef(false);
  const live = useRef(true);
  const wantRef = useRef(want);
  useEffect(() => {
    wantRef.current = want;
  }, [want]);

  useEffect(() => {
    live.current = true;
    if (!url || !width) return;
    let opened: PdfDoc | null = null;
    openFiling(url)
      .then((d) => {
        opened = d;
        if (live.current) setDoc(d);
        else d.destroy();
      })
      .catch(() => live.current && setFailed(true));
    return () => {
      live.current = false;
      opened?.destroy();
    };
  }, [url, width]);

  useEffect(() => {
    if (!doc || running.current) return;
    running.current = true;
    (async () => {
      try {
        while (live.current && drawn.current.length < Math.min(wantRef.current, doc.numPages)) {
          const p = await drawPage(doc, drawn.current.length + 1, width);
          if (drawn.current.length === 0) setAspect(p.aspect);
          drawn.current = [...drawn.current, p.src];
          if (live.current) setPages(drawn.current);
        }
      } catch {
        if (live.current && drawn.current.length === 0) setFailed(true);
      }
      running.current = false;
    })();
  }, [doc, want, width]);

  const total = doc?.numPages ?? null;
  return { pages, total, aspect, failed, ready: failed || (total !== null && pages.length >= Math.min(total, want)) };
}

const ZOOMS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];

/** What an AI app gets: the filing's own PDF link on NSE and a plain ask. */
export function promptFor(f: Filing, symbol: string) {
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

// Claude and ChatGPT open with the prompt typed in. Gemini can't take one in its link, so the
// prompt is copied first for every app.
const AI_APPS = [
  { name: "Claude", href: CHAT_LINKS.Claude },
  { name: "ChatGPT", href: CHAT_LINKS.ChatGPT },
  { name: "Gemini", href: () => "https://gemini.google.com/app" },
];

function AskAI({ f, symbol, wide }: { f: Filing; symbol: string; wide: boolean }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const prompt = promptFor(f, symbol);
  const copy = () => navigator.clipboard?.writeText(prompt).catch(() => {});

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="btn-raise inline-flex h-10 items-center gap-2 rounded-full bg-background pl-1.5 pr-4 text-sm font-medium"
      >
        <span className="flex" aria-hidden>
          {AI_APPS.map((a, i) => (
            <span
              key={a.name}
              className={cn("grid size-7 place-items-center rounded-full bg-background ring-2 ring-background shadow-[0_0_0_1px_rgb(var(--foreground)/0.08)]", i > 0 && "-ml-2")}
            >
              <AppMark app={appNamed(a.name)!} size={14} />
            </span>
          ))}
        </span>
        {wide ? "Ask your AI" : "Ask AI"}
      </button>
      <div
        role="menu"
        data-closed={open ? undefined : ""}
        aria-hidden={!open}
        className="menu-pop depth-card absolute right-0 top-12 z-20 w-60 rounded-2xl border border-border bg-background p-1.5 shadow-xl"
      >
          {AI_APPS.map((a) => (
            <a
              key={a.name}
              role="menuitem"
              href={a.href(prompt)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                copy();
                track("filing-ask-ai", { app: a.name });
                setOpen(false);
              }}
              className="flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors hover:bg-muted"
            >
              <AppMark app={appNamed(a.name)!} size={18} />
              {a.name}
              <ArrowUpRight className="ml-auto h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
            </a>
          ))}
          <div className="my-1 h-px bg-border" />
          <button
            role="menuitem"
            onClick={() => {
              copy();
              track("filing-ask-ai", { app: "copy" });
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors hover:bg-muted"
          >
            {copied ? (
              <Check className="h-[18px] w-[18px] text-brand" strokeWidth={2.25} />
            ) : (
              <Copy className="h-[18px] w-[18px] text-muted-foreground" strokeWidth={1.75} />
            )}
            {copied ? "Copied" : "Copy prompt"}
          </button>
      </div>
    </div>
  );
}

/**
 * A filing, read inside Foursight: a large window over the page on desktop, the whole
 * screen on a phone. Pages scroll inside it; zoom with the buttons, Ctrl or Cmd with plus
 * and minus, or a trackpad pinch. It opens and closes with the same motion as every other
 * sheet on the site (useSheetMotion), and stays mounted until its close has played out.
 */
export function FilingViewer({ f, symbol, open, onClose, onHidden }: { f: Filing; symbol: string; open: boolean; onClose: () => void; onHidden: () => void }) {
  // Only ever mounted after a tap, so the window is there to measure from the start.
  const [vw, setVw] = useState(() => (typeof window === "undefined" ? 0 : window.innerWidth));
  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  useSheetMotion({ open, panel: panelRef, scrim: scrimRef, onHidden });
  useLayoutEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const on = () => setVw(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const wide = vw >= 768;
  const fit = wide ? Math.min(840, vw - 200) : vw - 24;
  const [zoom, setZoom] = useState(1);
  const [want, setWant] = useState(3);
  const [cur, setCur] = useState(1);
  // Pages are drawn once, sharp enough for 1.5x; the width is fixed when the viewer opens.
  const [drawW] = useState(() => (typeof window === "undefined" ? 0 : window.innerWidth >= 768 ? 900 : 560));
  const { pages, total, aspect, failed, ready } = useDoc(f.url, drawW, want);
  const scroller = useRef<HTMLDivElement | null>(null);
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  const step = (dir: 1 | -1) =>
    setZoom((z) => {
      const i = ZOOMS.findIndex((x) => x >= z - 0.001);
      return ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, (i < 0 ? ZOOMS.length - 1 : i) + dir))];
    });

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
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
  }, [open]);

  // A trackpad pinch arrives as a wheel event with ctrlKey set.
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

  if (!vw) return null;
  const iconBtn = "hit grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-muted active:bg-muted";
  const width = fit * zoom;
  const count = total ?? 1;
  const panel = (
    <div className="flex h-full flex-col">
      <div className="relative z-10 flex h-16 shrink-0 items-center gap-2 border-b border-border px-2 sm:px-3">
        <button onClick={onClose} aria-label="Close" className={iconBtn}>
          {wide ? <X className="h-5 w-5" strokeWidth={1.75} /> : <ChevronLeft className="h-6 w-6" strokeWidth={2} />}
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold leading-tight">{f.category}</h2>
          <p className="truncate text-sm text-muted-foreground">
            {[filedWhen(f.time), pagesLabel(total), wide ? f.size : null].filter(Boolean).join(" · ")}
          </p>
        </div>
        {f.url && <AskAI f={f} symbol={symbol} wide={wide} />}
        {f.url && (
          <Tooltip content="Open on NSE" describe={false} side="bottom">
            <a href={f.url} target="_blank" rel="noopener noreferrer" aria-label="Open on NSE" className={iconBtn}>
              <ArrowUpRight className="h-5 w-5" strokeWidth={1.75} />
            </a>
          </Tooltip>
        )}
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        data-filing-viewer
        data-pdf-done={ready ? "" : undefined}
        className="relative flex-1 overflow-auto overscroll-contain bg-muted/70 dark:bg-black/30"
      >
        <div className="mx-auto flex flex-col gap-4 px-3 pb-28 pt-4 sm:pt-6" style={{ width: width + 24, minWidth: "100%" }}>
          {failed ? (
            <p className="pt-10 text-center text-muted-foreground">
              This filing isn&apos;t loading right now.{" "}
              {f.url && (
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-4">
                  Open it on NSE
                </a>
              )}
            </p>
          ) : (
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
            ))
          )}
        </div>
      </div>

      {!failed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center">
          <div className="depth-card pointer-events-auto flex h-11 items-center rounded-full border border-border bg-background/95 px-1.5 text-sm shadow-lg backdrop-blur">
            <span className="px-3 tabular-nums text-muted-foreground">
              {cur} / {total ?? "–"}
            </span>
            <span className="h-5 w-px bg-border" />
            <button onClick={() => step(-1)} aria-label="Zoom out" className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted">
              <Minus className="h-4 w-4" strokeWidth={2} />
            </button>
            <button onClick={() => setZoom(1)} aria-label="Reset zoom" className="w-12 text-center font-medium tabular-nums">
              {Math.round(zoom * 100)}%
            </button>
            <button onClick={() => step(1)} aria-label="Zoom in" className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted">
              <Plus className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(
    <div className={cn("fixed inset-0 z-[60]", !open && "pointer-events-none")} role="dialog" aria-modal="true" aria-label={f.category}>
      <div ref={scrimRef} className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={cn(
          "absolute overflow-hidden bg-background outline-none will-change-transform",
          wide ? "inset-x-6 bottom-0 top-6 rounded-t-[24px] shadow-2xl lg:inset-x-10 lg:top-8" : "inset-0",
        )}
      >
        {panel}
      </div>
    </div>,
    document.body,
  );
}
