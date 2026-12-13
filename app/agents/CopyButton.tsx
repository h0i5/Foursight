"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { track } from "@/app/lib/analytics";

/**
 * Copies text and says so for two seconds. The label keeps its width so nothing moves.
 * `compact` shows just the icon on phones (the label stays for screen readers), so the
 * button fits beside an address or in the corner of a code box without covering it.
 */
export function CopyButton({
  text,
  label = "Copy",
  compact = false,
  className,
  what,
}: {
  text: string;
  label?: string;
  compact?: boolean;
  className?: string;
  /** What was copied, for analytics: the prompt, the server address or an app's setup code. */
  what?: Record<string, string>;
}) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      if (what) track("agent-copy", what);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {}
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "hit inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors",
        compact && "max-sm:w-9 max-sm:justify-center max-sm:px-0",
        done ? "bg-brand/10 text-brand" : "bg-foreground text-background hover:bg-foreground/85",
        className,
      )}
      aria-live="polite"
    >
      {done ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      <span className={cn("grid", compact && "max-sm:sr-only")}>
        <span className={cn("col-start-1 row-start-1", done && "invisible")}>{label}</span>
        <span className={cn("col-start-1 row-start-1", !done && "invisible")}>Copied</span>
      </span>
    </button>
  );
}
