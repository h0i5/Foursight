"use client";
import { useLayoutEffect, useRef } from "react";
import { haptic } from "@/app/lib/haptics";

/** Every sheet opens and closes at this speed and on this curve. */
export const SHEET_MS = 340;
export const SHEET_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

export const isPhone = () => window.matchMedia("(max-width: 639px)").matches;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const yOf = (el: HTMLElement) => new DOMMatrix(getComputedStyle(el).transform).m42;

/**
 * One animation for every drawer and sheet, opening and closing, so each tap
 * looks the same. It runs with the Web Animations API from wherever the panel
 * is now, so a close that starts mid-open, or a release mid-drag, carries on
 * smoothly instead of jumping. The first frame is set before paint, so the
 * panel never flashes in its open spot.
 *
 * On phones the panel slides up from the bottom; on larger screens it fades
 * and grows slightly. `onHidden` runs once the close has finished.
 */
export function useSheetMotion({
  open,
  panel,
  scrim,
  onHidden,
  scale = 0.96,
}: {
  open: boolean;
  panel: React.RefObject<HTMLElement | null>;
  scrim: React.RefObject<HTMLElement | null>;
  onHidden: () => void;
  scale?: number;
}) {
  const hidden = useRef(onHidden);
  useLayoutEffect(() => {
    hidden.current = onHidden;
  });
  const running = useRef<Animation[]>([]);
  const fling = useRef(0);
  const started = useRef(false);
  const done = useRef(false);

  // Stop whatever is playing and keep the panel where it is now.
  const freeze = () => {
    for (const a of running.current) {
      try {
        a.commitStyles();
      } catch {}
      a.cancel();
    }
    running.current = [];
  };

  const run = (show: boolean, speed = 0) => {
    const p = panel.current, s = scrim.current;
    if (!p || !s) return;
    freeze();
    const phone = isPhone();
    let ms = SHEET_MS;
    let from: Keyframe, to: Keyframe;
    if (phone) {
      const y = yOf(p), end = show ? 0 : p.offsetHeight;
      // A fast flick keeps its speed instead of slowing to the usual pace.
      if (speed > 0) ms = Math.min(SHEET_MS, Math.max(180, Math.abs(end - y) / speed));
      from = { transform: `translateY(${y}px)`, opacity: 1 };
      to = { transform: `translateY(${end}px)`, opacity: 1 };
    } else {
      const cs = getComputedStyle(p);
      from = { transform: cs.transform === "none" ? "scale(1)" : cs.transform, opacity: cs.opacity };
      to = { transform: show ? "scale(1)" : `scale(${scale})`, opacity: show ? 1 : 0 };
    }
    if (reduced()) ms = 0;
    const timing: KeyframeAnimationOptions = { duration: ms, easing: SHEET_EASE, fill: "forwards" };
    const a = p.animate([from, to], timing);
    const b = s.animate([{ opacity: getComputedStyle(s).opacity }, { opacity: show ? 1 : 0 }], timing);
    running.current = [a, b];
    const finish = () => {
      if (running.current[0] !== a) return;
      freeze();
      if (!show && !done.current) {
        done.current = true;
        hidden.current();
      }
    };
    a.finished.then(finish, () => {});
    // If the page is hidden and animations stall, still close on time.
    if (!show) setTimeout(finish, ms + 250);
  };

  useLayoutEffect(() => {
    const p = panel.current, s = scrim.current;
    if (!p || !s) return;
    if (!started.current) {
      if (!open) return;
      started.current = true;
      // Start fully hidden, before the first paint.
      if (isPhone()) {
        p.style.transform = `translateY(${p.offsetHeight}px)`;
        haptic("snap");
      } else {
        p.style.transform = `scale(${scale})`;
        p.style.opacity = "0";
      }
      s.style.opacity = "0";
    }
    if (open) done.current = false;
    run(open, fling.current);
    fling.current = 0;
    // run reads refs only; it should fire on open changes alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return {
    /** Follow the finger: `off` is how far below its open spot the panel sits. */
    follow(off: number) {
      const p = panel.current, s = scrim.current;
      if (!p || !s) return;
      freeze();
      p.style.transform = `translateY(${off}px)`;
      s.style.opacity = String(Math.max(0, Math.min(1, 1 - off / p.offsetHeight)));
    },
    /** Let go: spring back open, or note the flick speed for the close that follows. */
    release(dismiss: boolean, speed: number) {
      if (dismiss) fling.current = Math.max(0, speed);
      else run(true);
    },
  };
}
