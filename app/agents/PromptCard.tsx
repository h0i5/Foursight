"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { CopyButton } from "./CopyButton";

/** The prompt, folded to its first lines until opened. Copy always copies all of it. */
export function PromptCard({ prompt }: { prompt: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-3xl border border-border bg-background text-left">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
        <p className="text-[13px] font-semibold text-muted-foreground">Prompt</p>
        <CopyButton text={prompt} label="Copy prompt" />
      </div>
      <div className="relative">
        <pre
          id="agent-prompt"
          className={cn(
            "whitespace-pre-wrap break-words px-5 pt-4 font-mono text-[13px] leading-6 text-foreground/90",
            open ? "pb-4" : "max-h-[8.5rem] overflow-hidden pb-0",
          )}
        >
          {prompt}
        </pre>
        {!open && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent" aria-hidden />}
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="agent-prompt"
        className="hit flex w-full items-center justify-center gap-1.5 rounded-b-3xl py-3 text-[13px] font-semibold text-muted-foreground hover:text-foreground"
      >
        {open ? "Show less" : "Show the whole prompt"}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
    </div>
  );
}
