"use client";
import { useEffect, useState } from "react";
import { cn } from "@/app/lib/utils";

/** One key, drawn as a small key cap. */
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-grid place-items-center h-6 min-w-6 px-1.5 rounded-md border border-border bg-background",
        "font-sans text-xs font-medium leading-none text-muted-foreground shadow-[0_1px_0_rgb(var(--border))]",
        className
      )}
    >
      {children}
    </kbd>
  );
}

/** The search shortcut: ⌘ K on Apple devices, Ctrl K elsewhere. Blank until the device is known. */
export function SearchShortcut({ className }: { className?: string }) {
  const [mac, setMac] = useState<boolean | null>(null);
  useEffect(() => {
    const p = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? "";
    setMac(/mac|iphone|ipad|ipod/i.test(p));
  }, []);
  return (
    <span aria-hidden className={cn("inline-flex items-center gap-1 transition-opacity", mac == null && "opacity-0", className)}>
      <Kbd className={mac ? "text-[13px]" : undefined}>{mac ? "⌘" : "Ctrl"}</Kbd>
      <Kbd>K</Kbd>
    </span>
  );
}
