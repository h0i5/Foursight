import type { Range } from "@/app/lib/api";

// Market times are Indian, so labels use IST wherever the reader is.
const IST = 5.5 * 3600 * 1000;
const ist = (t: number) => new Date(t + IST);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "10 am", "8 Dec", "Jan" or "2026", read in IST. */
export function tickLabel(t: number, kind: "time" | "day" | "month" | "year") {
  const d = ist(t);
  if (kind === "time") {
    const h = d.getUTCHours(), m = d.getUTCMinutes();
    const h12 = h % 12 || 12;
    return `${h12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
  }
  if (kind === "day") return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  if (kind === "month") return MONTHS[d.getUTCMonth()];
  return String(d.getUTCFullYear());
}

/**
 * A few quiet x-axis ticks for a price line: the first point of each hour on 1D,
 * each day on 1W and 1M, each month on 1Y, thinned to at most `max` evenly
 * spread ones. Returns point indexes, so they line up with an index-spaced chart.
 */
export function timeTicks(ts: number[], range: Range, max = 5): { i: number; label: string }[] {
  if (ts.length < 2) return [];
  const key = (t: number) => {
    const d = ist(t);
    if (range === "1D") return d.getUTCHours();
    if (range === "1Y") return d.getUTCFullYear() * 12 + d.getUTCMonth();
    return d.getUTCFullYear() * 400 + d.getUTCMonth() * 32 + d.getUTCDate();
  };
  const kind = range === "1D" ? "time" : range === "1Y" ? "month" : "day";
  const n = ts.length;
  // Skip boundaries hugging either edge, where a centred label would be cut off.
  const edge = Math.max(1, Math.round(n * 0.06));
  const cands: number[] = [];
  for (let i = 1; i < n; i++) if (key(ts[i]) !== key(ts[i - 1]) && i >= edge && i <= n - 1 - edge) cands.push(i);
  let picked = cands;
  if (cands.length > max) {
    const step = Math.ceil(cands.length / max);
    picked = cands.filter((_, k) => k % step === 0);
  }
  return picked.map((i) => {
    // On 1D the boundary point can be a minute or two past the hour; label the hour itself.
    const t = range === "1D" ? ts[i] - (ist(ts[i]).getUTCMinutes() * 60000) : ts[i];
    return { i, label: tickLabel(t, range === "1Y" && ist(ts[i]).getUTCMonth() === 0 ? "year" : kind) };
  });
}
