import { cn } from "@/app/lib/utils";

/**
 * Foursight's mark: a rising line with binoculars sitting in its dip.
 * Drawn in a 100×100 box. `badge` puts it in a teal circle, as the app shows it.
 */
export function LogoMark({ size = 32, badge = true, className }: { size?: number; badge?: boolean; className?: string }) {
  const ink = badge ? "rgb(var(--brand-foreground))" : "rgb(var(--brand))";
  const hole = badge ? "rgb(var(--brand))" : "rgb(var(--background))";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden className={cn("shrink-0", className)}>
      {badge && <circle cx="50" cy="50" r="50" fill="rgb(var(--brand))" />}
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
