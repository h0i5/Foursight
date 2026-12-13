"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { haptic } from "@/app/lib/haptics";
import { cn } from "@/app/lib/utils";

/*
 * What a button says while its action runs. The label rolls up and out, a spinner rolls
 * in; when the action works the spinner rolls up and a tick rolls in and draws itself.
 * All three sit in one grid cell, so the button keeps the width of its widest state and
 * nothing around it moves. With reduced motion the states fade instead of rolling.
 */

export type Phase = "idle" | "busy" | "done";

export function ActionLabel({ phase, children, className }: { phase: Phase; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("act", className)} data-phase={phase}>
      <span data-l="label" aria-hidden={phase !== "idle"}>
        {children}
      </span>
      <span data-l="spin" aria-hidden>
        <svg className="act-spin" width="18" height="18" viewBox="0 0 18 18" fill="none">
          <circle cx="9" cy="9" r="7" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
          <path d="M9 2a7 7 0 0 1 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
      <span data-l="tick" aria-hidden>
        <svg className="act-tick" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 10.5l3.6 3.6 7.4-8.2" pathLength={1} />
        </svg>
      </span>
      {/* Screen readers hear the change once, not the animation. */}
      <span className="sr-only" role="status">
        {phase === "busy" ? "Working" : phase === "done" ? "Done" : ""}
      </span>
    </span>
  );
}

const MIN_BUSY = 420; // a spinner that flashes for a frame feels like a glitch
const HOLD = 1100; // how long the tick stays before the label comes back

/**
 * Runs an action behind a button. `run` resolves to true when it worked; the tick shows
 * and a success tap plays. Anything else rolls the label back and shakes the button once.
 * `then` runs after the tick has been seen, for actions that move on (close a form).
 */
export function useAction(opts: { hold?: number } = {}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [shake, setShake] = useState(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const run = useCallback(
    async (fn: () => Promise<boolean>, then?: () => void) => {
      if (phase !== "idle") return;
      setPhase("busy");
      const started = performance.now();
      let ok = false;
      try {
        ok = await fn();
      } catch {
        ok = false;
      }
      const wait = Math.max(0, MIN_BUSY - (performance.now() - started));
      later(() => {
        if (ok) {
          setPhase("done");
          haptic("success");
          later(() => {
            setPhase("idle");
            then?.();
          }, opts.hold ?? HOLD);
        } else {
          setPhase("idle");
          haptic("error");
          setShake((n) => n + 1);
        }
      }, wait);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phase, opts.hold]
  );

  return {
    phase,
    run,
    /** Spread on the button: blocks taps while busy without the dimmed disabled look, and shakes on failure. */
    buttonProps: {
      "aria-busy": phase === "busy" || undefined,
      "data-shake": shake ? shake % 2 : undefined,
      "data-acting": phase !== "idle" || undefined,
    },
  };
}
