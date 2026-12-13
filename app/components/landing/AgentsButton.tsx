import Link from "next/link";
import { HoverArrow } from "@/app/components/ds/HoverArrow";
import { appNamed } from "@/app/lib/agent/apps";
import { AppMark } from "@/app/components/agents/AppTile";
import { cn } from "@/app/lib/utils";

const LOGOS = ["Claude", "ChatGPT", "Cursor"].map((n) => appNamed(n)!);

/**
 * The way in to /agents, beside Sign up: a plain round outline with three app marks and
 * "For agents". Same height as Sign up, so nothing moves.
 */
export function AgentsButton({ className, onClick }: { className?: string; onClick?: () => void }) {
  return (
    <Link
      href="/agents"
      onClick={onClick}
      aria-label="Foursight for agents"
      className={cn(
        "btn btn-outline group inline-flex h-12 items-center justify-center gap-2.5 rounded-full border border-border bg-background pl-4 pr-6 text-[15px] font-semibold text-foreground whitespace-nowrap transition-transform duration-150 hover:bg-muted/60 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <span className="flex items-center -space-x-1.5" aria-hidden>
        {LOGOS.map((a) => (
          <span key={a.name} className="grid size-6 place-items-center rounded-full bg-background ring-1 ring-border">
            <AppMark app={a} size={13} />
          </span>
        ))}
      </span>
      <span>For agents</span>
      <HoverArrow className="text-muted-foreground" />
    </Link>
  );
}
