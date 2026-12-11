/**
 * Small taps you feel on phones.
 *
 * Android: the Vibration API, with very short pulses.
 * iPhone: Safari has no Vibration API, but on iOS 18 and later flipping a hidden
 * `<input type="checkbox" switch>` plays the system's light tick. That only works while
 * handling a touch, so ticks that come after a network wait (an order going through) may
 * not be felt on iPhone. Elsewhere nothing happens.
 *
 * Off when someone has turned it off here, and off by default when the phone asks for
 * reduced motion (they can still turn it on).
 */

export type Haptic =
  /** One step while sliding along the chart. */
  | "tick"
  /** A firmer step: the chart's high or low, or crossing the open/previous-close line. */
  | "detent"
  /** Picking an option: a chart range, Line or Candles, a tab. */
  | "select"
  /** A sheet or drawer settling open or shut. */
  | "snap"
  /** It worked: an order placed, a stock added to the watchlist. */
  | "success"
  /** It didn't. */
  | "error";

const PULSE: Record<Haptic, number | number[]> = {
  tick: 8,
  detent: 16,
  select: 10,
  snap: 12,
  success: [14, 70, 22],
  error: [24, 60, 24, 60, 24],
};
// How many system ticks each one is on iPhone, and the gap between them.
const IOS: Record<Haptic, number> = { tick: 1, detent: 1, select: 1, snap: 1, success: 2, error: 3 };
const IOS_GAP = 90;

// A fast slide across the chart passes many points; capping ticks at about one every
// 45ms makes it feel like a smooth run of detents rather than a stutter or a buzz.
const MIN_GAP: Partial<Record<Haptic, number>> = { tick: 45, detent: 20 };

const KEY = "foursight:haptics";

const ios = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/** Whether this device can do haptics at all. */
export function hapticsSupported() {
  if (typeof window === "undefined") return false;
  return typeof navigator.vibrate === "function" || ios();
}

/** The setting: on, off, or not chosen (then on unless reduced motion is set). */
export function hapticsEnabled() {
  if (typeof window === "undefined") return false;
  let v: string | null = null;
  try {
    v = localStorage.getItem(KEY);
  } catch {}
  if (v === "on") return true;
  if (v === "off") return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function setHapticsEnabled(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
}

function iosTick() {
  const label = document.createElement("label");
  label.ariaHidden = "true";
  label.style.display = "none";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  label.appendChild(input);
  document.head.appendChild(label);
  label.click();
  label.remove();
}

let last = 0;

export function haptic(kind: Haptic) {
  if (!hapticsSupported() || !hapticsEnabled()) return;
  const now = performance.now();
  const gap = MIN_GAP[kind];
  if (gap && now - last < gap) return;
  last = now;
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(PULSE[kind]);
    } else {
      iosTick();
      for (let n = 1; n < IOS[kind]; n++) setTimeout(iosTick, n * IOS_GAP);
    }
  } catch {}
}
