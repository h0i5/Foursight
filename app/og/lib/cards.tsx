/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
/**
 * The two kinds of link-preview card, drawn with next/og (flexbox and a subset of CSS only).
 *
 * QuoteCard: stock and index pages. The instrument, today's price and change with the time it
 * was read, and the day's chart, on the site's dark colours.
 * HillsCard: every other page. A line about the page over the landing page's pixel hills, in day
 * colours while the market is open and night colours after the close.
 */
import type { ReactNode } from "react";
import { OG_SIZE, type OgTheme } from "./theme";
import { darkTint, TILE_RADIUS } from "@/app/lib/logo-tile";
import { bseFlameSvg, hillsSvg, markSvg, nightSkySvg, nseSvg, sparkSvg, svgUrl } from "./art";

const { width: W, height: H } = OG_SIZE;

function Root({ t, padding, children }: { t: OgTheme; padding: string; children: ReactNode }) {
  return (
    <div
      style={{
        width: W, height: H, display: "flex", flexDirection: "column", position: "relative",
        boxSizing: "border-box", overflow: "hidden", padding, background: t.bg, color: t.fg, fontFamily: "Geist",
      }}
    >
      {children}
    </div>
  );
}

export function Brand({ t, size = 44 }: { t: OgTheme; size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: Math.round(size * 0.32) }}>
      <img src={svgUrl(markSvg(t))} width={size} height={size} />
      <div style={{ display: "flex", fontFamily: "Orbiter", fontWeight: 700, fontSize: Math.round(size * 0.78), letterSpacing: -0.5 }}>
        Foursight
      </div>
    </div>
  );
}

export type Icon =
  | { kind: "logo"; src: string }
  | { kind: "letter"; letter: string; hue: number }
  | { kind: "index"; exchange: "NSE" | "BSE"; badge: string };

/**
 * Icon, as on the site: a stock's logo on a white rounded-square tile, or its initials on a soft
 * tint in the same tile; an index's exchange mark on a white circle with its code tag.
 */
export function Avatar({ t, icon, size }: { t: OgTheme; icon: Icon; size: number }) {
  const inner =
    icon.kind === "logo" ? (
      <img src={icon.src} width={Math.round(size * 0.7)} height={Math.round(size * 0.7)} style={{ objectFit: "contain" }} />
    ) : icon.kind === "letter" ? (
      <div
        style={{
          display: "flex", fontFamily: "Orbiter", fontWeight: 700, color: darkTint(icon.hue).fg,
          fontSize: Math.round(size * (icon.letter.length > 1 ? 0.36 : 0.42)),
        }}
      >
        {icon.letter}
      </div>
    ) : icon.exchange === "NSE" ? (
      <img src={svgUrl(nseSvg)} width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} />
    ) : (
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ display: "flex", fontFamily: "Geist", fontWeight: 600, fontSize: Math.round(size * 0.3), color: "#23366C", letterSpacing: -0.5 }}>
          BSE
        </div>
        <img src={svgUrl(bseFlameSvg)} width={Math.round(size * 0.15)} height={Math.round(size * 0.28)} />
      </div>
    );
  const tag = icon.kind === "index" ? icon.badge : null;
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size, flexShrink: 0 }}>
      <div
        style={{
          display: "flex", width: size, height: size, alignItems: "center", justifyContent: "center",
          borderRadius: icon.kind === "index" ? size : Math.round(size * TILE_RADIUS),
          background: icon.kind === "letter" ? darkTint(icon.hue).bg : "#ffffff",
        }}
      >
        {inner}
      </div>
      {tag && (
        <div
          style={{
            display: "flex", position: "absolute", right: -Math.round(size * 0.14), bottom: -Math.round(size * 0.06),
            height: Math.round(size * 0.38), padding: `0 ${Math.round(size * 0.09)}px`, borderRadius: size, alignItems: "center",
            background: t.fg, color: t.bg, border: `${Math.max(2, Math.round(size * 0.04))}px solid ${t.bg}`,
            fontFamily: "Orbiter", fontWeight: 800, fontSize: Math.round(size * 0.2),
          }}
        >
          {tag}
        </div>
      )}
    </div>
  );
}

/* ─── Quote card ─────────────────────────────────────────────────────── */

export type QuoteCardProps = {
  t: OgTheme;
  icon: Icon;
  name: string;
  /** "RELIANCE · NSE" or "NSE index". */
  sub: string;
  /** Formatted price or level, or null when no quote came back. */
  value: string | null;
  up: boolean;
  /** "+18.20 (+1.24%)" */
  change: string | null;
  /** "12 Dec, 3:30 PM IST" */
  asOf: string | null;
  series: number[];
  /** Shown in place of the price when there's no quote. */
  fallback: string;
};

export function QuoteCard(p: QuoteCardProps) {
  const { t } = p;
  const col = p.up ? t.pos : t.neg;
  const nameSize = p.name.length > 26 ? 40 : p.name.length > 20 ? 44 : 50;
  return (
    <Root t={t} padding="60px 72px 0">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24, maxWidth: 820 }}>
          <Avatar t={t} icon={p.icon} size={88} />
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", fontFamily: "Orbiter", fontWeight: 700, fontSize: nameSize, letterSpacing: -1, lineHeight: 1.1 }}>
              {p.name}
            </div>
            <div style={{ display: "flex", fontSize: 28, color: t.muted }}>{p.sub}</div>
          </div>
        </div>
        <Brand t={t} size={40} />
      </div>
      {p.value ? (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontFamily: "Orbiter", fontWeight: 800, fontSize: 124, letterSpacing: -4, marginTop: 34, lineHeight: 1 }}>
            {p.value}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 14, fontSize: 32 }}>
            {p.change && <div style={{ display: "flex", color: col, fontWeight: 600 }}>{p.change}</div>}
            {p.asOf && <div style={{ display: "flex", color: t.muted }}>{p.asOf}</div>}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", fontSize: 36, color: t.muted, marginTop: 48, maxWidth: 900, lineHeight: 1.3 }}>{p.fallback}</div>
      )}
      {p.series.length > 2 && (
        <img
          src={svgUrl(sparkSvg(p.series, W, 210, p.value ? col : t.brand))}
          width={W}
          height={210}
          style={{ position: "absolute", left: 0, bottom: 0 }}
        />
      )}
    </Root>
  );
}

/* ─── Pixel-hills card ──────────────────────────────────────────────── */

export type HillsCardProps = {
  t: OgTheme;
  /** A big figure above the title, such as a count. */
  big?: string;
  title: string;
  sub: string;
  /** Prices for the front hills; the landing page uses NIFTYBEES's day. */
  series: number[];
};

const SUN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" shape-rendering="crispEdges"><g fill="#a7d0ca"><rect x="2" y="0" width="4" height="1"/><rect x="1" y="1" width="6" height="1"/><rect x="0" y="2" width="8" height="4"/><rect x="1" y="6" width="6" height="1"/><rect x="2" y="7" width="4" height="1"/></g></svg>`;

export function HillsCard({ t, big, title, sub, series }: HillsCardProps) {
  const titleSize = big ? 56 : title.length > 34 ? 62 : 74;
  return (
    <Root t={t} padding="60px 72px">
      {t.night ? (
        <img src={svgUrl(nightSkySvg(W, H))} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />
      ) : (
        <img src={svgUrl(SUN)} width={64} height={64} style={{ position: "absolute", right: 120, top: 56 }} />
      )}
      <img src={svgUrl(hillsSvg(series, t))} width={W} height={280} style={{ position: "absolute", left: 0, bottom: 0 }} />
      {/* In-flow content after absolute layers, so it paints on top. */}
      <div style={{ display: "flex", flexDirection: "column", position: "relative" }}>
        <Brand t={t} size={48} />
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: big ? 30 : 44, maxWidth: 1000 }}>
          {big && (
            <div style={{ display: "flex", fontFamily: "Orbiter", fontWeight: 800, fontSize: 104, letterSpacing: -4, lineHeight: 1, color: t.night ? t.pos : t.brand }}>
              {big}
            </div>
          )}
          <div style={{ display: "flex", fontFamily: "Orbiter", fontWeight: 700, fontSize: titleSize, letterSpacing: -2, lineHeight: 1.04 }}>
            {title}
          </div>
          <div style={{ display: "flex", fontSize: 32, color: t.muted, lineHeight: 1.3 }}>{sub}</div>
        </div>
      </div>
    </Root>
  );
}
