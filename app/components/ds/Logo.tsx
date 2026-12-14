import { useId } from "react";
import { cn } from "@/app/lib/utils";

/**
 * Foursight's mark: a rising line with binoculars sitting in its dip.
 * Drawn in a 100×100 box. `badge` puts it on a teal rounded square, as the app shows it.
 * Circles are kept for avatars and index marks, so the logo is never one.
 */

/** Corner radius of the logo's square, and of every app tile beside it, as a share of its size. */
export const LOGO_RADIUS = 0.28;

/**
 * `shadow={false}` leaves off the logo's own drop shadow (a CSS filter), for a box that draws the
 * same shadow itself. A filter gets its own render surface, which shakes while it is scaled.
 */
export function LogoMark({ size = 32, badge = true, shadow = true, className }: { size?: number; badge?: boolean; shadow?: boolean; className?: string }) {
  const ink = badge ? "rgb(var(--brand-foreground))" : "rgb(var(--brand))";
  const hole = badge ? "rgb(var(--brand))" : "rgb(var(--background))";
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const r = LOGO_RADIUS * 100;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className={cn("shrink-0", badge && shadow && "logo-badge", className)}>
      {badge && (
        <>
          <defs>
            {/* Light from above, as on the buttons: a lighter top and a darker foot. */}
            <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.30" />
              <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.22" />
            </linearGradient>
            {/* A light edge along the top, a dark rim along the bottom. */}
            <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
              <stop offset="0.18" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.82" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.35" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" rx={r} fill="rgb(var(--brand))" />
          <rect width="100" height="100" rx={r} fill={`url(#${id}-sheen)`} opacity="0.6" />
          <rect x="1" y="1" width="98" height="98" rx={r - 1} fill="none" stroke={`url(#${id}-rim)`} strokeWidth="2" opacity="0.55" />
        </>
      )}
      <MarkPaths ink={ink} hole={hole} />
    </svg>
  );
}

export function MarkPaths({ ink, hole }: { ink: string; hole: string }) {
  return (
    <>
      <polyline points="20,70 40,50 54,66 80,38" fill="none" stroke={ink} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <g fill={ink}>
        <circle cx="50" cy="40" r="4.6" />
        <circle cx="59.5" cy="40" r="4.6" />
        <rect x="50" y="35.6" width="9.5" height="5" />
        <rect x="47.8" y="31.4" width="4.4" height="4.4" />
        <rect x="57.3" y="31.4" width="4.4" height="4.4" />
      </g>
      <g fill={hole}>
        <circle cx="50" cy="40.6" r="2" />
        <circle cx="59.5" cy="40.6" r="2" />
      </g>
    </>
  );
}
