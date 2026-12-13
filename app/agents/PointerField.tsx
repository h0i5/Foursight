"use client";
import { useEffect, useRef } from "react";

/**
 * Tiles inside lean away from the pointer and drift a little with it, the way the logos round
 * T3 Code's headline do. Mark each one with data-repel="<strength>" (1 is a full push). Only
 * transforms change, so nothing in the layout moves. Off on touch screens and with reduced motion.
 */
export function PointerField({ children, className }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-repel]"));
    const st = els.map((el) => ({ k: Number(el.dataset.repel) || 1, x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0 }));
    const RADIUS = 240;
    const PUSH = 30;
    let mx = -1e5;
    let my = -1e5;
    let raf = 0;

    const aim = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      els.forEach((el, i) => {
        const s = st[i];
        const b = el.getBoundingClientRect();
        // The box includes the current lean, so take it off to find where the tile rests.
        const cx = b.left + b.width / 2 - s.x;
        const cy = b.top + b.height / 2 - s.y;
        const dx = cx - mx;
        const dy = cy - my;
        const d = Math.hypot(dx, dy) || 1;
        const near = Math.max(0, 1 - d / RADIUS);
        const push = PUSH * near * near * s.k;
        const far = mx < -1e4 ? 0 : 1;
        const px = far * ((mx - w / 2) / w) * -12 * s.k;
        const py = far * ((my - h / 2) / h) * -8 * s.k;
        s.tx = (dx / d) * push + px;
        s.ty = (dy / d) * push + py;
        s.tr = (dx / d) * push * 0.35;
      });
    };
    const tick = () => {
      let moving = false;
      els.forEach((el, i) => {
        const s = st[i];
        s.x += (s.tx - s.x) * 0.14;
        s.y += (s.ty - s.y) * 0.14;
        s.r += (s.tr - s.r) * 0.14;
        if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.tr - s.r) > 0.05) moving = true;
        el.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0) rotate(${s.r.toFixed(2)}deg)`;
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
