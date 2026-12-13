"use client";
import { useEffect, useRef } from "react";

/**
 * The tiles inside drift a little with the pointer, all the same way, deeper ones a bit more,
 * like a light parallax across the page. Nothing reacts to the pointer coming close. Mark each
 * tile with data-depth="<0 to 1>". Only transforms change, so nothing in the layout moves.
 * Off on touch screens and with reduced motion.
 */
export function PointerField({ children, className }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-depth]"));
    const st = els.map((el) => ({ k: Number(el.dataset.depth) || 1, x: 0, y: 0, tx: 0, ty: 0 }));
    const DRIFT_X = 10;
    const DRIFT_Y = 6;
    let mx = -1e5;
    let my = -1e5;
    let raf = 0;

    const aim = () => {
      const on = mx > -1e4;
      const fx = on ? (mx / window.innerWidth - 0.5) * -2 : 0;
      const fy = on ? (my / window.innerHeight - 0.5) * -2 : 0;
      st.forEach((s) => {
        s.tx = fx * DRIFT_X * s.k;
        s.ty = fy * DRIFT_Y * s.k;
      });
    };
    const tick = () => {
      let moving = false;
      els.forEach((el, i) => {
        const s = st[i];
        s.x += (s.tx - s.x) * 0.08;
        s.y += (s.ty - s.y) * 0.08;
        if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) > 0.03) moving = true;
        el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0)`;
      });
      raf = moving ? requestAnimationFrame(tick) : 0;
    };
    const go = () => {
      aim();
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      mx = e.clientX;
      my = e.clientY;
      go();
    };
    const leave = () => {
      mx = my = -1e5;
      go();
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
      els.forEach((el) => (el.style.transform = ""));
    };
  }, []);
  return (
    <div ref={box} className={className}>
      {children}
    </div>
  );
}
