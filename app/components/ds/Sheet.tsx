"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { haptic } from "@/app/lib/haptics";

const phone = () => window.matchMedia("(max-width: 639px)").matches;
// Past the top, the sheet gives a little and then resists, like iOS.
const rubber = (d: number) => 48 * (1 - 1 / (d / 160 + 1));

/**
 * A drawer that slides up from the bottom on phones and a centred dialog on
 * larger screens. On phones it follows the finger: drag it down far or fast
 * to dismiss, or let go and it springs back. The back gesture, Escape and a
 * tap outside also close it.
 */
export function Sheet({ open, onClose, title, children, className }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; className?: string }) {
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);

  // Mount, then slide in on the next frame; slide out, then unmount.
  useEffect(() => {
    if (open) {
      setMounted(true);
      let b = 0;
      const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setShown(true))));
      return () => (cancelAnimationFrame(a), cancelAnimationFrame(b));
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), 320);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!shown) return;
    panel.current?.focus({ preventScroll: true });
    if (phone()) haptic("snap");
  }, [shown]);

  // While open: Escape, the back gesture, and no page scroll behind.
  useEffect(() => {
    if (!open) return;
    const last = document.activeElement as HTMLElement | null;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", esc);
    const html = document.documentElement;
    const prev = [document.body.style.overflow, html.style.overflow];
    document.body.style.overflow = html.style.overflow = "hidden";
    history.pushState({ ...history.state, sheet: true }, "");
    let popped = false;
    const pop = (e: PopStateEvent) => {
      if (e.state?.sheet) return;
      popped = true;
      close.current();
    };
    window.addEventListener("popstate", pop);
    return () => {
      document.removeEventListener("keydown", esc);
      window.removeEventListener("popstate", pop);
      [document.body.style.overflow, html.style.overflow] = prev;
      if (!popped && history.state?.sheet) history.back();
      last?.focus?.({ preventScroll: true });
    };
  }, [open]);

  // Short content drags the whole sheet. Tall content scrolls, and the
  // handle and title still drag it.
  useLayoutEffect(() => {
    const el = body.current;
    if (!mounted || !el) return;
    const check = () => setScrolls(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    for (const c of Array.from(el.children)) ro.observe(c);
    return () => ro.disconnect();
  }, [mounted, children]);

  const drag = useRef<{ id: number; y0: number; y: number; t: number; v: number; on: boolean } | null>(null);
  const dragged = useRef(false);
  const move = (dy: number) => {
    const p = panel.current!, s = scrim.current!;
    const off = dy >= 0 ? dy : -rubber(-dy);
    p.style.transition = s.style.transition = "none";
    p.style.transform = `translateY(${off}px)`;
    s.style.opacity = String(Math.max(0, 1 - off / p.offsetHeight));
  };
  const release = (dismiss: boolean) => {
    const p = panel.current!, s = scrim.current!;
    p.style.transition = s.style.transition = "";
    dragged.current = true;
    setTimeout(() => (dragged.current = false), 0);
    haptic(dismiss ? "snap" : "tick");
    if (dismiss) {
      // Carry on from where the finger let go, at the speed it was moving.
      p.style.transform = "translateY(100%)";
      s.style.opacity = "0";
      close.current();
    } else {
      p.style.transform = "translateY(0)";
      s.style.opacity = "";
      p.addEventListener("transitionend", () => (p.style.transform = ""), { once: true });
    }
  };

  const onDown = (e: React.PointerEvent) => {
    if (!phone() || e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (t.closest("input,textarea,select,[contenteditable]")) return;
    if (scrolls && body.current?.contains(t)) return;
    drag.current = { id: e.pointerId, y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0, on: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y0;
    if (!d.on) {
      if (Math.abs(dy) < 6) return;
      d.on = true;
      panel.current!.setPointerCapture(e.pointerId);
    }
    const dt = e.timeStamp - d.t;
    if (dt > 0) d.v = 0.7 * ((e.clientY - d.y) / dt) + 0.3 * d.v;
    d.y = e.clientY;
    d.t = e.timeStamp;
    move(dy);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.on) return;
    const dy = e.clientY - d.y0;
    const h = panel.current!.offsetHeight;
    release(e.type === "pointerup" && dy > 0 && (dy > h * 0.35 || (d.v > 0.5 && dy > 24)));
  };

  if (!mounted || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
      <div
        ref={scrim}
        onClick={() => close.current()}
        className={cn(
          "absolute inset-0 bg-black/50 touch-none transition-opacity duration-300 motion-reduce:transition-none",
          shown ? "opacity-100" : "opacity-0"
        )}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={(e) => dragged.current && e.stopPropagation()}
        className={cn(
          "relative w-full sm:max-w-md max-h-[92dvh] flex flex-col bg-background outline-none touch-none",
          "rounded-t-[28px] sm:rounded-[28px] shadow-2xl",
          "transition-[transform,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
          shown ? "translate-y-0 sm:opacity-100 sm:scale-100" : "translate-y-full sm:translate-y-0 sm:opacity-0 sm:scale-95",
          className
        )}
      >
        {/* Fills the gap under the sheet when it's pulled up past the top. */}
        <div aria-hidden className="sm:hidden absolute inset-x-0 top-full h-24 bg-background" />
        <button
          type="button"
          onClick={() => close.current()}
          aria-label="Close"
          className="sm:hidden shrink-0 grid place-items-center h-7 w-full pt-2"
        >
          <span className="h-[5px] w-10 rounded-full bg-muted-foreground/30" />
        </button>
        <div className="flex items-center justify-between px-6 pt-2 sm:pt-6 pb-4 shrink-0">
          {title && <h2 className="font-display text-xl font-semibold">{title}</h2>}
          <button
            type="button"
            onClick={() => close.current()}
            aria-label="Close"
            className="hidden sm:grid ml-auto h-9 w-9 place-items-center rounded-full hover:bg-muted"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>
        <div
          ref={body}
          className={cn(
            "px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain",
            scrolls ? "touch-pan-y" : "touch-none"
          )}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
