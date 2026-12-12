"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { cn } from "@/app/lib/utils";

/*
 * Foursight's toast: one dark pill, low on the screen. A coloured circle says what
 * happened, the line says it in a few words, and an action sits on the right when
 * there's somewhere to go. On phones it rises above the tab bar and the Buy/Sell bar
 * (see .toaster in globals.css). Slides in on the drawers' curve, stays about four
 * seconds (longer while a finger or the pointer rests on it), and swipes down to go.
 *
 * Two lines at most: a title of a few words and, if needed, one line of detail. Write both
 * to fit a 320px phone (about 18 characters for a title beside an action, 26 without); a
 * longer one is cut with an ellipsis rather than wrapping. A success the person can see
 * where they pressed (a tick on the button, a receipt) needs no toast.
 */

type Kind = "success" | "error" | "info";
export type ToastAction = { label: string; href?: string; onClick?: () => void };
export type ToastOptions = { title: string; description?: string; action?: ToastAction; duration?: number };
type Item = ToastOptions & { id: number; kind: Kind };

let items: Item[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function show(kind: Kind, o: ToastOptions) {
  const id = nextId++;
  // The same message twice replaces the first; at most three show at once.
  items = [...items.filter((i) => i.title !== o.title), { ...o, kind, id }].slice(-3);
  emit();
  return id;
}

function remove(id: number) {
  items = items.filter((i) => i.id !== id);
  emit();
}

export const toast = {
  success: (o: ToastOptions) => show("success", o),
  error: (o: ToastOptions) => show("error", o),
  /** Neutral news, like an order that waits for the market to open. */
  info: (o: ToastOptions) => show("info", o),
};

const EMPTY: Item[] = [];
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items, () => EMPTY);
  return (
    <section aria-label="Notifications" className="toaster">
      {list.map((t) => (
        <ToastView key={t.id} item={t} />
      ))}
    </section>
  );
}

const ICON: Record<Kind, React.ReactNode> = {
  success: <path d="M3.5 8.5l3 3 6-7" />,
  error: <path d="M8 4.2v4.6M8 11.4v.2" />,
  info: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 5v3.2l2 1.3" />
    </>
  ),
};

function ToastView({ item }: { item: Item }) {
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const duration = item.duration ?? (item.kind === "error" ? 5000 : 4000);

  // Count down while nobody is holding it; start over when they let go.
  useEffect(() => {
    if (held || leaving) return;
    const t = setTimeout(() => setLeaving(true), duration);
    return () => clearTimeout(t);
  }, [held, leaving, duration]);

  // Let the exit play, then drop it from the list.
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => remove(item.id), 200);
    return () => clearTimeout(t);
  }, [leaving, item.id]);

  const close = () => setLeaving(true);
  const a = item.action;

  return (
    <div
      data-toast
      data-kind={item.kind}
      data-leaving={leaving || undefined}
      role={item.kind === "error" ? "alert" : "status"}
      style={drag ? { transform: `translateY(${drag}px)`, opacity: Math.max(0, 1 - drag / 120), transition: "none" } : undefined}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onPointerDown={(e) => {
        start.current = e.clientY;
        setHeld(true);
      }}
      onPointerMove={(e) => {
        if (start.current != null) setDrag(Math.max(0, e.clientY - start.current));
      }}
      onPointerUp={() => {
        start.current = null;
        if (drag > 40) close();
        setDrag(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        setDrag(0);
        setHeld(false);
      }}
      className="toast"
    >
      <span className={cn("toast-icon", `toast-icon-${item.kind}`)} aria-hidden>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {ICON[item.kind]}
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p data-toast-title className="text-[15px] font-medium leading-tight">
          {item.title}
        </p>
        {item.description && (
          <p data-toast-detail className="mt-0.5 text-[13px] leading-tight text-white/60">
            {item.description}
          </p>
        )}
      </div>
      {a &&
        (a.href ? (
          <Link href={a.href} onClick={close} className="toast-action">
            {a.label}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => {
              a.onClick?.();
              close();
            }}
            className="toast-action"
          >
            {a.label}
          </button>
        ))}
    </div>
  );
}
