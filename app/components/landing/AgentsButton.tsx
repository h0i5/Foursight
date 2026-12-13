import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { appNamed } from "@/app/lib/agent/apps";
import { AppMark } from "@/app/components/agents/AppTile";
import { cn } from "@/app/lib/utils";

const LOGOS = ["Claude", "ChatGPT", "Cursor"].map((n) => appNamed(n)!);

/**
 * The way in to /agents, beside Sign up: a plain round outline with three app marks and
 * "For agents", and a small New tag on the top-right corner. Same height as Sign up, so
 * nothing moves.
 */
export function AgentsButton({ className }: { className?: string }) {
  return (
    <Link
      href="/agents"
      aria-label="Foursight for agents, new"
      className={cn(
        "group relative inline-flex h-12 items-center justify-center gap-2.5 rounded-full border border-border bg-background pl-4 pr-6 text-[15px] font-semibold text-foreground whitespace-nowrap transition-transform duration-150 hover:bg-muted/60 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      <span className="absolute -top-2.5 right-5 rounded-full bg-brand sm:-right-2 px-2 py-0.5 text-[10.5px] font-semibold leading-4 text-brand-foreground shadow-sm">
        New
      </span>
      <span className="flex items-center -space-x-1.5" aria-hidden>
        {LOGOS.map((a) => (
          <span key={a.name} className="grid size-6 place-items-center rounded-full bg-background ring-1 ring-border">
            <AppMark app={a} size={13} />
          </span>
        ))}
      </span>
      <span>For agents</span>
      <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
