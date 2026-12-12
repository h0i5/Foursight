/**
 * NSE equity market hours, in India time (UTC+05:30, no daylight saving).
 *
 * Normal trading runs 9:15 AM to 3:30 PM on weekdays that aren't exchange holidays.
 * Holidays are data, not code: NSE declares extra ones at short notice (15 Jan 2026 was
 * added for the Maharashtra civic elections), so add them here when it does.
 * Source: NSE circular "Trading holidays for the calendar year 2026" (12 Dec 2025).
 */
export const HOLIDAYS: Record<string, string> = {
  "2026-01-15": "Maharashtra civic elections",
  "2026-01-26": "Republic Day",
  "2026-03-03": "Holi",
  "2026-03-26": "Shri Ram Navami",
  "2026-03-31": "Shri Mahavir Jayanti",
  "2026-04-03": "Good Friday",
  "2026-04-14": "Dr. Baba Saheb Ambedkar Jayanti",
  "2026-05-01": "Maharashtra Day",
  "2026-05-28": "Bakri Id",
  "2026-06-26": "Muharram",
  "2026-09-14": "Ganesh Chaturthi",
  "2026-10-02": "Mahatma Gandhi Jayanti",
  "2026-10-20": "Dussehra",
  "2026-11-10": "Diwali Balipratipada",
  "2026-11-24": "Guru Nanak Jayanti",
  "2026-12-25": "Christmas",
};

const IST_MS = 330 * 60 * 1000;
export const OPEN_MIN = 9 * 60 + 15;
export const CLOSE_MIN = 15 * 60 + 30;

/** India wall-clock parts of an instant. */
function ist(now: Date) {
  const t = new Date(now.getTime() + IST_MS);
  return {
    date: t.toISOString().slice(0, 10),
    weekday: t.getUTCDay(),
    minutes: t.getUTCHours() * 60 + t.getUTCMinutes(),
  };
}

/** Whether NSE trades at all on this India date (YYYY-MM-DD). */
export function tradingDay(date: string): boolean {
  const wd = new Date(date + "T00:00:00Z").getUTCDay();
  return wd >= 1 && wd <= 5 && !HOLIDAYS[date];
}

export function marketOpen(now = new Date()): boolean {
  const p = ist(now);
  return tradingDay(p.date) && p.minutes >= OPEN_MIN && p.minutes < CLOSE_MIN;
}

/** The instant of the next 9:15 AM open after `now` (today's, if it hasn't come yet). */
export function nextOpen(now = new Date()): Date {
  const p = ist(now);
  let d = p.date;
  if (!(tradingDay(d) && p.minutes < OPEN_MIN)) {
    do d = new Date(Date.parse(d + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10);
    while (!tradingDay(d));
  }
  return new Date(Date.parse(d + "T00:00:00Z") + OPEN_MIN * 60_000 - IST_MS);
}

export type MarketStatus = {
  open: boolean;
  /** One short line: "Market open · closes at 3:30 PM" or "Market closed · opens Mon at 9:15 AM". */
  label: string;
  /** Why it's closed today, when today is a holiday. */
  holiday: string | null;
};

const dayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const wdFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" });

export function marketStatus(now = new Date()): MarketStatus {
  const p = ist(now);
  const holiday = HOLIDAYS[p.date] ?? null;
  if (marketOpen(now)) return { open: true, label: "Market open · closes at 3:30 PM", holiday: null };
  const next = nextOpen(now);
  const days = Math.round((Date.parse(ist(next).date) - Date.parse(p.date)) / 86_400_000);
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : days < 7 ? wdFmt.format(next) : dayFmt.format(next);
  const closed = holiday ? `Market closed for ${holiday}` : "Market closed";
  return { open: false, label: `${closed} · opens ${when} at 9:15 AM`, holiday };
}
