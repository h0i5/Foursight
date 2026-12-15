"use client";
import { Children, cloneElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode, Ref } from "react";
import { createPortal } from "react-dom";

/** The first hover waits this long; once one tip has shown, the next opens at once for a moment. */
const DELAY_MS = 400;
const WARM_MS = 500;
const GAP = 8;
const EDGE = 8;

const INTERACTIVE = "a[href],button,input,select,textarea,summary,[role=button],[role=link]";

let lastClose = 0;
let closeOpen: (() => void) | null = null;

type Props = {
  /** What the tip says. Plain text, or text with a key cap (`<kbd>`). */
  content: ReactNode;
  /** One element; it gets the tip's handlers and ref. */
  children: ReactElement<Record<string, unknown>>;
  /**
   * Also give the text to screen readers, as the trigger's description. On by default; turn it
   * off when the trigger's label already says it.
   */
  describe?: boolean;
  /** The description for screen readers when `content` isn't plain text. */
  label?: string;
  /** Show only when the trigger's own text is cut off. */
  truncated?: boolean;
  side?: "top" | "bottom";
};

/**
 * Foursight's tooltip, used in place of the browser's `title`. One dark pill, like the toast,
 * above the element (below when there's no room). It opens on mouse hover after a short wait,
 * on keyboard focus at once, and on a tap for things that do nothing else when tapped. It
 * closes on leave, click, scroll, Escape or a tap elsewhere, and turns to a plain fade under
 * reduced motion. The tip itself is hidden from screen readers; the text reaches them as the
 * trigger's description instead.
 */
export function Tooltip({ content, children, describe = true, label, truncated, side = "top" }: Props) {
  const id = useId();
  const [el, setEl] = useState<HTMLElement | null>(null);
  const tip = useRef<HTMLDivElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const [shown, setShown] = useState(false);
  const [below, setBelow] = useState(side === "bottom");

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setOpen((was) => {
      if (was) lastClose = Date.now();
      return false;
    });
    setShown(false);
  }, []);

  const show = useCallback(
    (now: boolean) => {
      if (!el || content == null || content === "") return;
      if (truncated && el.scrollWidth <= el.clientWidth) return;
      clearTimeout(timer.current);
      const go = () => {
        if (closeOpen && closeOpen !== hide) closeOpen();
        closeOpen = hide;
        setMounted(true);
        setOpen(true);
      };
      if (now || Date.now() - lastClose < WARM_MS) go();
      else timer.current = setTimeout(go, DELAY_MS);
    },
    [el, content, truncated, hide]
  );

  // Place it before paint, then let it fade in from there.
  useLayoutEffect(() => {
    openRef.current = open;
    const t = tip.current;
    if (!open || !el || !t) return;
    const r = el.getBoundingClientRect();
    const w = t.offsetWidth, h = t.offsetHeight;
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const roomAbove = r.top - GAP - h >= EDGE;
    const roomBelow = r.bottom + GAP + h <= vh - EDGE;
    const down = side === "bottom" ? roomBelow || !roomAbove : !roomAbove && roomBelow;
    t.style.top = `${Math.round(down ? r.bottom + GAP : r.top - GAP - h)}px`;
    t.style.left = `${Math.round(Math.min(Math.max(r.left + r.width / 2 - w / 2, EDGE), vw - w - EDGE))}px`;
    setBelow(down);
    const f = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(f);
  }, [open, el, side]);

  // While open: close on scroll, resize, Escape, or a press anywhere but the trigger.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
    const onDown = (e: PointerEvent) => !el?.contains(e.target as Node) && hide();
    window.addEventListener("scroll", hide, { capture: true, passive: true });
    window.addEventListener("resize", hide);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("scroll", hide, { capture: true });
      window.removeEventListener("resize", hide);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, el, hide]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (closeOpen === hide) closeOpen = null;
    },
    [hide]
  );

  // Listen on the element itself, so the child's own handlers stay untouched.
  useEffect(() => {
    if (!el) return;
    let pointer = "mouse";
    const enter = (e: PointerEvent) => e.pointerType === "mouse" && show(false);
    const leave = (e: PointerEvent) => e.pointerType === "mouse" && hide();
    const down = (e: PointerEvent) => {
      pointer = e.pointerType;
      if (pointer === "mouse") hide();
    };
    // A tap opens the tip only on things a tap does nothing else on.
    const click = () => {
      if (pointer === "mouse" || el.closest(INTERACTIVE)) return;
      if (openRef.current) hide();
      else show(true);
    };
    const focus = (e: FocusEvent) => e.target === el && el.matches(":focus-visible") && show(true);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointerdown", down);
    el.addEventListener("click", click);
    el.addEventListener("focus", focus);
    el.addEventListener("blur", hide);
    return () => {
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("click", click);
      el.removeEventListener("focus", focus);
      el.removeEventListener("blur", hide);
    };
  }, [el, show, hide]);

  const p = children.props;
  const text = label ?? (typeof content === "string" ? content : undefined);
  const describing = describe && !!text;
  const trig = cloneElement(
    children,
    {
      ref: useMergedRef(setEl, p.ref as Ref<HTMLElement> | undefined),
      "aria-describedby": describing ? [p["aria-describedby"], id].filter(Boolean).join(" ") : p["aria-describedby"],
    },
    // The description rides inside the trigger, hidden, so it's in the static HTML too.
    ...(describing
      ? [
          ...Children.toArray(p.children as ReactNode),
          <span key="tip-text" id={id} hidden>
            {text}
          </span>,
        ]
      : [])
  );

  return (
    <>
      {trig}
      {mounted &&
        createPortal(
          <div ref={tip} aria-hidden className="tip" data-side={below ? "bottom" : "top"} data-closed={shown ? undefined : ""}>
            {content}
          </div>,
          document.body
        )}
    </>
  );
}

/** One ref callback that feeds ours and the child's own, kept stable across renders. */
function useMergedRef<T>(ours: (node: T | null) => void, theirs: Ref<T> | undefined) {
  return useCallback(
    (node: T | null) => {
      ours(node);
      if (typeof theirs === "function") theirs(node);
      else if (theirs) setCurrent(theirs, node);
    },
    [ours, theirs]
  );
}

function setCurrent<T>(ref: { current: T | null }, node: T | null) {
  ref.current = node;
}
