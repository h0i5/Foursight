"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { CopyButton } from "./CopyButton";

/** Folded height: the first three lines and the top padding. */
const FOLDED = 88;

/** The prompt, folded to its first lines until opened; it slides open and shut. Copy always copies all of it. */
export function PromptCard({ prompt }: { prompt: string }) {
  const [open, setOpen] = useState(false);
  const pre = useRef<HTMLPreElement>(null);
  const [full, setFull] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = pre.current;
    if (!el) return;
    const measure = () => setFull(el.scrollHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="rounded-3xl border border-border bg-background text-left">
      {/* The button's corner sits inside the card's: 24px card radius = 8px gap + 16px button radius (h-8 pill). */}
      <div className="flex items-center justify-between gap-3 border-b border-border py-2 pl-5 pr-2">
        <p className="text-[13px] font-semibold text-muted-foreground">Prompt</p>
        <CopyButton text={prompt} label="Copy prompt" what={{ what: "prompt" }} className="h-8" />
      </div>
      <div
        className="relative overflow-hidden transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{ height: open && full ? full : FOLDED }}
      >
        <pre
          ref={pre}
          id="agent-prompt"
          className="whitespace-pre-wrap break-words px-5 py-4 font-mono text-[13px] leading-6 text-foreground/90"
        >
          {prompt}
        </pre>
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent transition-opacity duration-300",
            open ? "opacity-0" : "opacity-100",
          )}
          aria-hidden
        />
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="agent-prompt"
        className="hit flex w-full items-center justify-center gap-1.5 rounded-b-3xl py-3 text-[13px] font-semibold text-muted-foreground hover:text-foreground"
      >
        {open ? "Show less" : "Show the whole prompt"}
        <ChevronDown className={cn("size-4 transition-transform duration-300", open && "rotate-180")} aria-hidden />
      </button>
    </div>
  );
}
