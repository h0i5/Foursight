"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/app/lib/utils";

/** Copies text and says so for two seconds. The label keeps its width so nothing moves. */
export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {}
  }
  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "hit inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors",
        done ? "bg-brand/10 text-brand" : "bg-foreground text-background hover:bg-foreground/85",
        className,
      )}
      aria-live="polite"
    >
      {done ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
      <span className="grid">
        <span className={cn("col-start-1 row-start-1", done && "invisible")}>{label}</span>
        <span className={cn("col-start-1 row-start-1", !done && "invisible")}>Copied</span>
      </span>
    </button>
  );
}
