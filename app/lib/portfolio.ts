import type { Account, Profit } from "./api";

export type Position = {
  symbol: string;
  quantity: number;
  avgPrice: number;
  ltp: number;
  cost: number;
  value: number;
  pnl: number;
  pnlPct: number;
  /** Change since the previous close. */
  dayChange: number;
};

export type Summary = {
  positions: Position[];
  cash: number;
  invested: number; // cost of what you hold now
  holdingsValue: number;
  total: number; // cash + holdings at market price
  pnl: number;
  pnlPct: number;
  /** Change in the value of today's holdings since the previous close. */
  dayChange: number;
  dayChangePct: number;
};

/**
 * Works out positions from quantities, average prices and latest prices,
 * so the numbers on screen always add up to the total shown.
 */
export function summarize(acct: Account, profit: Profit | null): Summary {
  const positions = acct.holdings
    .filter((h) => h.quantity > 0)
    .map((h) => {
      const live = profit?.bySymbol[h.symbol];
      const ltp = live?.ltp || h.avgPrice;
      const cost = h.quantity * h.avgPrice;
      const value = h.quantity * ltp;
      const dayChange = h.quantity * (live?.dayChange ?? 0);
      return { ...h, ltp, cost, value, pnl: value - cost, pnlPct: cost ? ((value - cost) / cost) * 100 : 0, dayChange };
    })
    .sort((a, b) => b.value - a.value);
  const invested = positions.reduce((s, p) => s + p.cost, 0);
  const holdingsValue = positions.reduce((s, p) => s + p.value, 0);
  const pnl = holdingsValue - invested;
  const dayChange = positions.reduce((s, p) => s + p.dayChange, 0);
  // Measured against what the holdings were worth at the previous close.
  const before = holdingsValue - dayChange;
  return {
    positions,
    cash: acct.cash,
    invested,
    holdingsValue,
    total: acct.cash + holdingsValue,
    pnl,
    pnlPct: invested ? (pnl / invested) * 100 : 0,
    dayChange,
    dayChangePct: before > 0 ? (dayChange / before) * 100 : 0,
  };
}

export const ALLOC_COLORS = ["#037a68", "#3ecf8e", "#7048e8", "#e8590c", "#1971c2", "#d6336c", "#f08c00", "#0c8599"];
