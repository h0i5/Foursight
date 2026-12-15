import type { CSSProperties } from "react";
import type { AgentApp } from "@/app/lib/agent/apps";
import { LOGO_RADIUS, LogoMark } from "@/app/components/ds/Logo";
import { cn } from "@/app/lib/utils";
import { Tooltip } from "@/app/components/ds/Tooltip";

/** An app's mark on a rounded tile, the way app icons sit on a home screen. */
export function AppTile({
  app,
  size = 48,
  className,
  style,
  named = true,
}: {
  app: AgentApp;
  size?: number;
  className?: string;
  style?: CSSProperties;
  /** Show the app's name in a tooltip. Off where the name is already written beside it. */
  named?: boolean;
}) {
  const { Icon } = app;
  const tile = (
    <span
      className={cn("app-tile grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size, borderRadius: size * LOGO_RADIUS, ...style }}
    >
      <Icon
        aria-hidden
        style={{ width: size * 0.5, height: size * 0.5, color: app.color === "ink" ? undefined : app.color }}
        className={app.color === "ink" ? "text-foreground" : undefined}
      />
    </span>
  );
  return named ? (
    <Tooltip content={app.name} describe={false}>
      {tile}
    </Tooltip>
  ) : (
    tile
  );
}

/**
 * Foursight's own tile: the raised logo itself, with the same soft drop as the app tiles beside it.
 * The logo's tight drop is drawn here as a box shadow (.foursight-tile), not as the logo's CSS
 * filter: a filtered logo jittered while /agents scaled it in on load.
 */
export function FoursightTile({ size = 48, className, style }: { size?: number; className?: string; style?: CSSProperties }) {
  return (
    <span
      className={cn("foursight-tile block shrink-0", className)}
      style={{ width: size, height: size, borderRadius: size * LOGO_RADIUS, ...style }}
    >
      <LogoMark size={size} shadow={false} className="block" />
    </span>
  );
}

/** An app's mark alone, in its colour, with no tile round it. */
export function AppMark({ app, size = 18, className }: { app: AgentApp; size?: number; className?: string }) {
  const { Icon } = app;
  return (
    <Icon
      aria-hidden
      style={{ width: size, height: size, color: app.color === "ink" ? undefined : app.color }}
      className={cn("shrink-0", app.color === "ink" && "text-foreground", className)}
    />
  );
}

/** A small mark-and-name pill that sits inside a sentence. With `href` it's a link, see `ChipLink`. */
export function AppChip({ app, className }: { app: AgentApp; className?: string }) {
  const { Icon } = app;
  const tint = app.color === "ink" ? "rgb(var(--foreground) / 0.07)" : `${app.color}1f`;
  return (
    <span
      className={cn(
        "inline-flex translate-y-[-0.08em] items-center gap-1.5 whitespace-nowrap rounded-full py-[0.12em] pl-[0.45em] pr-[0.6em] align-middle text-[0.92em] font-semibold text-foreground",
        className,
      )}
      style={{ background: tint }}
    >
      <Icon aria-hidden className={cn("size-[1em]", app.color === "ink" && "text-foreground")} style={app.color === "ink" ? undefined : { color: app.color }} />
      {app.name}
    </span>
  );
}
