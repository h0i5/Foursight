import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { appNamed } from "@/app/lib/agent/apps";
import { AppMark } from "@/app/components/agents/AppTile";
import { cn } from "@/app/lib/utils";

export type AgentsButtonStyle = "line" | "logos" | "shimmer" | "logos-short" | "logos-corner";

const NewBadge = () => (
  <span className="rounded-full bg-brand/12 px-2 py-0.5 text-[11px] font-semibold leading-4 text-brand">New</span>
);

const LOGOS = ["Claude", "ChatGPT", "Cursor"].map((n) => appNamed(n)!);

/**
 * The way in to /agents, beside Sign up. Three looks to pick from:
 * line: a thin line of teal travels round the border, nothing inside it.
 * logos: a plain round outline with three app marks in front of the words.
 * shimmer: a still border, and a soft light passes across the words now and then.
 * logos-short: the logos, then just "For agents", New in front.
 * logos-corner: the logos and "For agents", New as a small tag on the top-right corner.
 * Same height as Sign up, so nothing moves.
 */
export function AgentsButton({ look = "line", className }: { look?: AgentsButtonStyle; className?: string }) {
  const logos = look === "logos" || look === "logos-short" || look === "logos-corner";
  const short = look === "logos-short" || look === "logos-corner";
  return (
    <Link
      href="/agents"
      aria-label="Foursight for agents, new"
      className={cn(
        "group inline-flex h-12 items-center justify-center gap-2.5 rounded-full pl-3 pr-6 text-[15px] font-semibold text-foreground whitespace-nowrap transition-transform duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        look === "line" && "glow-border glow-border--line",
        look !== "line" && "border border-border bg-background hover:bg-muted/60",
        look === "logos-corner" && "relative pl-4",
        className,
      )}
    >
      {look === "logos-corner" ? (
        <span className="absolute -right-2 -top-2.5 rounded-full bg-brand px-2 py-0.5 text-[10.5px] font-semibold leading-4 text-brand-foreground shadow-sm">New</span>
      ) : (
        <NewBadge />
      )}
      {logos && (
        <span className="flex items-center -space-x-1.5" aria-hidden>
          {LOGOS.map((a) => (
            <span key={a.name} className="grid size-6 place-items-center rounded-full bg-background ring-1 ring-border">
              <AppMark app={a} size={13} />
            </span>
          ))}
        </span>
      )}
      <span className={cn(look === "shimmer" && "text-shimmer")}>{short ? "For agents" : "Foursight for agents"}</span>
      <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
