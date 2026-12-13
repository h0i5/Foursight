"use client";
import { useState } from "react";
import { Star } from "@/app/components/ds/icons";
import { cn } from "@/app/lib/utils";

/**
 * The watchlist star. It pops as it fills and dips as it empties, but only when someone
 * presses it: the first load (unknown to on or off) changes it without a bounce.
 */
export function WatchStar({ on }: { on: boolean | null | undefined }) {
  const [prev, setPrev] = useState(on);
  const [bump, setBump] = useState({ n: 0, cls: "" });
  if (prev !== on) {
    setPrev(on);
    if (prev != null && on != null) setBump((b) => ({ n: b.n + 1, cls: on ? "star-pop" : "star-dip" }));
  }
  return <Star key={bump.n} variant={on ? "fill" : undefined} className={cn("h-5 w-5 transition-colors", on && "text-brand ri-strong", bump.cls)} strokeWidth={1.75} />;
}
