import { BRAND_COLOR, LOGO_SVG_DATA_URL, SITE_NAME } from "@/app/lib/site";

/**
 * The 1200×630 card that link previews show (X, WhatsApp, Slack, LinkedIn).
 * Drawn with next/og, which only supports flexbox and a subset of CSS.
 */
export function OgCard({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle: string }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: "#ffffff",
        color: "#0a0b0d",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_SVG_DATA_URL} width={72} height={72} alt="" />
        <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: -1 }}>{SITE_NAME}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {eyebrow && (
          <div style={{ fontSize: 30, color: BRAND_COLOR, fontWeight: 700, marginBottom: 16 }}>{eyebrow}</div>
        )}
        <div style={{ fontSize: title.length > 28 ? 64 : 84, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>
          {title}
        </div>
        <div style={{ fontSize: 34, color: "#5b616e", marginTop: 24 }}>{subtitle}</div>
      </div>
      <div style={{ display: "flex", height: 10, width: 160, borderRadius: 5, background: BRAND_COLOR }} />
    </div>
  );
}
