import { getOrders, type Order } from "@/app/lib/api";

/** At most this many orders go in one download, so a huge history can't run up reads. */
const MAX_ORDERS = 2_000;

/** Every order, newest first, a page of 50 at a time (the server's limit per request). */
async function allOrders(): Promise<Order[]> {
  const out: Order[] = [];
  const seen = new Set<number>();
  let before: number | undefined;
  while (out.length < MAX_ORDERS) {
    const page = await getOrders(before, 50);
    const fresh = page.orders.filter((o) => o.id === undefined || !seen.has(o.id));
    fresh.forEach((o) => o.id !== undefined && seen.add(o.id));
    out.push(...fresh);
    if (!fresh.length || page.nextBefore === null) break;
    before = page.nextBefore;
  }
  return out.slice(0, MAX_ORDERS);
}

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Order history as CSV, times in India time, for a spreadsheet or a tax tool. */
export function toCsv(orders: Order[]): string {
  const rows = [["Date", "Time", "Side", "Symbol", "Shares", "Price", "Value"]];
  for (const o of orders) {
    const d = o.time ? new Date(o.time) : null;
    rows.push([
      d ? d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : "",
      d ? d.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" }) : "",
      o.side === "BUY" ? "Buy" : "Sell",
      o.symbol,
      String(o.quantity),
      o.price.toFixed(2),
      (o.quantity * o.price).toFixed(2),
    ]);
  }
  return rows.map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

/** Fetches the whole history and saves it as foursight-orders-<date>.csv. Returns the count. */
export async function downloadOrders(): Promise<number> {
  const orders = await allOrders();
  const blob = new Blob([toCsv(orders)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `foursight-orders-${new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return orders.length;
}
