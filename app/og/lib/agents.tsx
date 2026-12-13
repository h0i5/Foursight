/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text */
/**
 * Link-preview cards for the agent pages, each drawn to look like its page:
 *
 * AgentsCard: /agents. The row of app tiles with Foursight raised in the middle, the headline, and
 * the teal prompt panel rising from the bottom edge with the prompt's first line in it.
 * ConnectCard: /connect. The sign-in card an app sends you to: app tiles, the dotted link to
 * Foursight, the question and the Allow button.
 * LeaderboardCard: /leaderboard. This week's top three as the page's podium cards.
 *
 * All three take the site's light or dark colours (DAY or DARK in theme.ts).
 */
import type { CSSProperties, ReactNode } from "react";
import { appMarkSvg } from "./app-marks";
import { markSvg, svgUrl } from "./art";
import { Brand } from "./cards";
import { OG_SIZE, type OgTheme } from "./theme";
import { patternSvg } from "./patterns";

const { width: W, height: H } = OG_SIZE;

/** Same rounding as LOGO_RADIUS in app/components/ds/Logo.tsx: app tiles and the Foursight tile. */
const TILE = 0.28;

/** Ink-coloured marks (ChatGPT, Cursor, Copilot) and the tile and panel surfaces, per colour mode. */
const surface = (t: OgTheme) =>
  t.bg === "#ffffff"
    ? { tile: "#ffffff", ring: "#e6e8ec", soft: "#f2f4f7", shadow: "0 14px 30px -14px rgba(0,0,0,0.30)", dot: "rgba(255,255,255,0.16)", dark: false }
    : { tile: "#1e2025", ring: "rgba(255,255,255,0.08)", soft: "#16181c", shadow: "0 14px 30px -12px rgba(0,0,0,0.85)", dot: "rgba(255,255,255,0.22)", dark: true };

/** Mark colours from app/lib/agent/apps.ts; null means the page's ink. */
const MARK_COLOUR: Record<string, string | null> = {
  Claude: "#D97757", ChatGPT: null, Gemini: null, Cursor: null, Copilot: null,
  Windsurf: "#0DA58B", "Le Chat": "#FA520F", Raycast: "#FF6363", Zed: "#2F6BE5",
};

function Root({ t, children, style }: { t: OgTheme; children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        width: W, height: H, display: "flex", flexDirection: "column", alignItems: "center", position: "relative",
        boxSizing: "border-box", overflow: "hidden", background: t.bg, color: t.fg, fontFamily: "Geist", ...style,
      }}
    >
      {children}
    </div>
  );
}

/** An app's mark on a rounded tile, as AppTile draws it on the site. */
function AppTile({ t, name, size, tilt = 0, style }: { t: OgTheme; name: string; size: number; tilt?: number; style?: CSSProperties }) {
  const s = surface(t);
  const mark = appMarkSvg(name, MARK_COLOUR[name] ?? t.fg);
  return (
    <div
      style={{
        display: "flex", width: size, height: size, flexShrink: 0, alignItems: "center", justifyContent: "center",
        borderRadius: Math.round(size * TILE), background: s.tile, border: `${Math.max(1, Math.round(size / 48))}px solid ${s.ring}`,
        boxShadow: s.shadow, ...(tilt ? { transform: `rotate(${tilt}deg)` } : {}), ...style,
      }}
    >
      {mark && <img src={svgUrl(mark)} width={Math.round(size * 0.5)} height={Math.round(size * 0.5)} />}
    </div>
  );
}

/** Foursight's own tile: the mark filling a teal tile, with the soft teal glow under it. */
function FoursightTile({ t, size }: { t: OgTheme; size: number }) {
  return (
    <div
      style={{
        display: "flex", width: size, height: size, flexShrink: 0, borderRadius: Math.round(size * TILE),
        boxShadow: `0 16px 36px -12px ${t.brand}b3`,
      }}
    >
      <img src={svgUrl(markSvg(t))} width={size} height={size} />
    </div>
  );
}

/** The site's teal panel with its faint dot grid. */
function DotPanel({ t, style, children }: { t: OgTheme; style?: CSSProperties; children: ReactNode }) {
  const dots = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><circle cx="11" cy="11" r="1.6" fill="${surface(t).dot}"/></svg>`;
  return (
    <div
      style={{
        display: "flex", flexDirection: "column", background: t.brand, backgroundImage: `url("${svgUrl(dots)}")`,
        backgroundSize: "22px 22px", backgroundRepeat: "repeat", ...style,
      }}
    >
      {children}
    </div>
  );
}

/* ─── /agents ───────────────────────────────────────────────────────── */

/** The prompt's opening line, as the folded prompt card shows it. */
export type AgentsCardProps = { t: OgTheme; firstLine: string };

export function AgentsCard({ t, firstLine }: AgentsCardProps) {
  const s = surface(t);
  return (
    <Root t={t} style={{ paddingTop: 56 }}>
      {/* Tiles, as in the page's hero: Foursight raised in the middle, the outer two smaller and lower. */}
      <div style={{ display: "flex", alignItems: "center" }}>
        <AppTile t={t} name="Claude" size={66} tilt={-6} style={{ marginRight: -8, marginTop: 14 }} />
        <AppTile t={t} name="ChatGPT" size={74} tilt={6} style={{ marginRight: -6 }} />
        <div style={{ display: "flex", margin: "0 8px" }}>
          <FoursightTile t={t} size={100} />
        </div>
        <AppTile t={t} name="Gemini" size={74} tilt={-6} style={{ marginLeft: -6 }} />
        <AppTile t={t} name="Cursor" size={66} tilt={6} style={{ marginLeft: -8, marginTop: 14 }} />
      </div>

      <div style={{ display: "flex", marginTop: 40, fontFamily: "Orbiter", fontWeight: 700, fontSize: 104, letterSpacing: -4, lineHeight: 1 }}>
        Foursight for<span style={{ color: t.brand, marginLeft: 26 }}>agents</span>
      </div>

      {/* The prompt panel, cut by the bottom edge like the page below the fold. */}
      <div style={{ display: "flex", position: "absolute", left: 160, top: 380, width: 880 }}>
        <div style={{ display: "flex", position: "absolute", right: 48, top: -42, gap: 10 }}>
          <AppTile t={t} name="Le Chat" size={58} tilt={-10} style={{ marginTop: 6 }} />
          <AppTile t={t} name="Zed" size={58} tilt={4} />
          <AppTile t={t} name="Copilot" size={58} tilt={12} style={{ marginTop: 6 }} />
        </div>
        <DotPanel t={t} style={{ width: 880, height: 330, borderRadius: 52, padding: "22px 16px 0" }}>
          <div style={{ display: "flex", padding: "0 14px 18px", fontSize: 26, fontWeight: 600, color: t.brandFg }}>
            Copy this into the AI you use
          </div>
          <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, borderRadius: 38, background: t.bg, border: `1px solid ${s.ring}` }}>
            <div
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 22px 18px 30px",
                borderBottom: `1px solid ${s.ring}`,
              }}
            >
              <div style={{ display: "flex", fontSize: 21, fontWeight: 600, color: t.muted }}>Prompt</div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 22px", borderRadius: 999, background: t.fg, color: t.bg, fontSize: 20, fontWeight: 600 }}>
                <CopyIcon colour={t.bg} />
                Copy prompt
              </div>
            </div>
            <div style={{ display: "flex", padding: "26px 30px", fontFamily: "Geist Mono", fontSize: 21, color: t.fg }}>{firstLine}</div>
          </div>
        </DotPanel>
      </div>
    </Root>
  );
}

function CopyIcon({ colour }: { colour: string }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
  return <img src={svgUrl(svg)} width={20} height={20} />;
}

/* ─── /connect ──────────────────────────────────────────────────────── */

export function ConnectCard({ t }: { t: OgTheme }) {
  const s = surface(t);
  const dots = Array.from({ length: 5 }, (_, i) => (
    <div key={i} style={{ display: "flex", width: 9, height: 9, borderRadius: 9, background: t.muted, opacity: 0.55 }} />
  ));
  return (
    <Root t={t} style={{ background: s.dark ? t.bg : s.soft }}>
      {/* The sign-in card, rising from the bottom edge. */}
      <div
        style={{
          display: "flex", flexDirection: "column", alignItems: "center", position: "absolute", top: 64, width: 720, height: 640,
          borderRadius: 56, background: s.dark ? s.soft : t.bg, border: `2px solid ${s.ring}`, padding: "52px 60px 0",
          ...(s.dark ? {} : { boxShadow: "0 30px 60px -30px rgba(0,0,0,0.18)" }),
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div style={{ display: "flex", position: "relative", width: 140, height: 96 }}>
            <AppTile t={t} name="ChatGPT" size={72} tilt={-10} style={{ position: "absolute", left: 0, top: 14 }} />
            <AppTile t={t} name="Claude" size={84} tilt={4} style={{ position: "absolute", left: 56, top: 4 }} />
          </div>
          <div style={{ display: "flex", gap: 10 }}>{dots}</div>
          <FoursightTile t={t} size={90} />
        </div>
        <div
          style={{
            display: "flex", marginTop: 40, fontFamily: "Orbiter", fontWeight: 700, fontSize: 58, letterSpacing: -2,
            lineHeight: 1.08, textAlign: "center",
          }}
        >
          Connect your AI to Foursight
        </div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 28, color: t.muted, textAlign: "center", lineHeight: 1.35 }}>
          Allow it once. Practice money only.
        </div>
        <div
          style={{
            display: "flex", width: "100%", marginTop: 40, height: 84, borderRadius: 999, alignItems: "center", justifyContent: "center",
            background: t.brand, color: t.brandFg, fontSize: 30, fontWeight: 600,
          }}
        >
          Allow
        </div>
      </div>
    </Root>
  );
}

/* ─── /leaderboard ──────────────────────────────────────────────────── */

export type OgLeader = { rank: number; name: string; handle: string; returnPct: number; pattern: number };

export function LeaderboardCard({ t, rows, span }: { t: OgTheme; rows: OgLeader[]; span: "week" | "month" }) {
  const s = surface(t);
  const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}%`;
  return (
    <Root t={t} style={{ alignItems: "stretch", padding: "60px 72px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", fontFamily: "Orbiter", fontWeight: 700, fontSize: 76, letterSpacing: -3, lineHeight: 1 }}>Leaderboard</div>
          <div style={{ display: "flex", fontSize: 30, color: t.muted }}>
            {rows.length ? `Best returns this ${span}, on practice money` : "The best returns each week and month, on practice money"}
          </div>
        </div>
        <Brand t={t} size={40} />
      </div>

      {rows.length ? (
        <div style={{ display: "flex", gap: 20, marginTop: 52, flexGrow: 1 }}>
          {rows.map((r) => {
            const first = r.rank === 1;
            return (
              <div
                key={r.handle}
                style={{
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, minWidth: 0,
                  borderRadius: 48, padding: "0 20px",
                  background: first ? `${t.brand}17` : s.soft, border: `2px solid ${first ? `${t.brand}4d` : "transparent"}`,
                }}
              >
                <div style={{ display: "flex", position: "relative", width: 104, height: 104 }}>
                  <img src={svgUrl(patternSvg(r.pattern, s.dark))} width={104} height={104} />
                  <div
                    style={{
                      display: "flex", position: "absolute", right: -6, bottom: -6, width: 42, height: 42, borderRadius: 42,
                      alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 600,
                      background: first ? t.brand : t.fg, color: first ? t.brandFg : t.bg, border: `4px solid ${first ? (s.dark ? "#10251d" : "#e7f1ef") : s.soft}`,
                    }}
                  >
                    {r.rank}
                  </div>
                </div>
                <div style={{ display: "flex", marginTop: 22, fontSize: 30, fontWeight: 600, maxWidth: "100%", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                  {r.name}
                </div>
                <div style={{ display: "flex", marginTop: 4, fontSize: 22, color: t.muted, maxWidth: "100%", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                  @{r.handle}
                </div>
                <div style={{ display: "flex", marginTop: 14, fontFamily: "Orbiter", fontWeight: 800, fontSize: 46, letterSpacing: -1, color: r.returnPct >= 0 ? t.pos : t.neg }}>
                  {pct(r.returnPct)}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </Root>
  );
}
