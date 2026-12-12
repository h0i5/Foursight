import { useId } from "react";
import type { IndexInfo } from "@/app/lib/indices";

/**
 * Round index icon: the exchange's mark on a white circle, the way stock logos show, with a small
 * tag naming the index (50, 30, BANK…) so indices on the same exchange stay apart.
 */
export function IndexIcon({ info, size = 40, tag = true }: { info: IndexInfo; size?: number; tag?: boolean }) {
  return (
    <span aria-hidden className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <span className="inline-grid h-full w-full place-items-center rounded-full bg-white ring-1 ring-inset ring-black/5">
        {info.exchange === "NSE" ? <NseMark size={Math.round(size * 0.6)} /> : <BseMark width={size * 0.74} />}
      </span>
      {tag && (
        <span
          className="absolute rounded-full bg-foreground text-background ring-2 ring-background font-display font-bold whitespace-nowrap"
          style={{
            right: -Math.round(size * 0.14),
            bottom: -Math.round(size * 0.06),
            height: Math.round(size * 0.38),
            lineHeight: `${Math.round(size * 0.38)}px`,
            padding: `0 ${Math.max(3, Math.round(size * 0.08))}px`,
            fontSize: Math.max(8, Math.round(size * 0.2)),
          }}
        >
          {info.badge}
        </span>
      )}
    </span>
  );
}

/** NSE's octagon mark, redrawn from the logo on nseindia.com. */
const P: Record<string, [number, number]> = {
  N: [0, -102], NE: [71, -72], E: [103, 0], SE: [71, 72], S: [0, 102], SW: [-70, 72], W: [-102, 0], NW: [-70, -72],
  iT: [0, -45], iR: [45, 0], iB: [0, 45], iL: [-45, 0],
};
const NSE_PARTS: [string, string][] = [
  ["NW N NE iT", "#E76E25"], ["NE iR iT", "#3B2E7D"], ["NE E SE iR", "#E76E25"], ["SE iB iR", "#EFB31D"],
  ["SE S SW iB", "#E22028"], ["SW iL iB", "#EFB31D"], ["SW W NW iL", "#E22028"], ["NW iT iL", "#EFB31D"],
];

function NseMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="-104 -104 208 208" className="block">
      {NSE_PARTS.map(([pts, fill]) => (
        <polygon key={pts} fill={fill} points={pts.split(" ").map((k) => P[k].join(",")).join(" ")} />
      ))}
    </svg>
  );
}

/** BSE's wordmark with its flame, redrawn from BSE's letterhead. */
function BseMark({ width }: { width: number }) {
  const id = useId();
  return (
    <svg width={width} height={(width * 34) / 56} viewBox="0 0 56 34" className="block overflow-visible">
      <defs>
        <linearGradient id={id} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0.1" stopColor="#FFCA01" />
          <stop offset="0.85" stopColor="#F16421" />
        </linearGradient>
      </defs>
      <text
        x="1"
        y="30.2"
        textLength="40"
        lengthAdjust="spacingAndGlyphs"
        transform="skewX(-12) translate(6.3 0)"
        fill="#23366C"
        style={{ fontFamily: "var(--font-sans), Arial, sans-serif", fontWeight: 800, fontSize: 14.6 }}
      >
        BSE
      </text>
      <path
        fill={`url(#${id})`}
        d="M46.6 3.2C43.4 7.6 43.6 12 46.6 15.2c2 2.1 4 3.1 4 5.4 2.4-1.6 3.6-4.2 2.8-7-1-3.4-5.8-5.2-6.8-10.4Z"
      />
      <path fill="#D2232A" d="M50.6 20.6c1.4-.4 2.6-1 3.4-1.8-.4 4.6-4.4 7.6-10.6 8.2l1-3.8c2.6-.2 4.6-1.2 6.2-2.6Z" />
    </svg>
  );
}
