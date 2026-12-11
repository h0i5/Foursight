"use client";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { useEffect, useMemo, useState } from "react";
import { Page, PageTitle } from "@/app/components/ds/Section";
import { Segmented } from "@/app/components/ds/Segmented";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { Empty } from "@/app/components/ds/Empty";
import { getOrders, type Order } from "@/app/lib/api";
import { Button } from "@/app/components/ds/Button";
import { OrderRow } from "../OrderRow";
import { WaitingOrders } from "../WaitingOrders";
import { sileo } from "sileo";
import { Download } from "lucide-react";
import { downloadOrders } from "@/app/lib/orders-csv";

function OrdersPageInner() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [side, setSide] = useState<"ALL" | "BUY" | "SELL">("ALL");
  const [exporting, setExporting] = useState(false);
  const exportCsv = () => {
    if (exporting) return;
    setExporting(true);
    downloadOrders()
      .then((n) => sileo.success({ title: `Saved ${n} ${n === 1 ? "order" : "orders"}` }))
      .catch(() => sileo.error({ title: "The download didn't work. Try again." }))
      .finally(() => setExporting(false));
  };
  useEffect(() => {
    getOrders()
      .then((p) => {
        setOrders(p.orders);
        setNext(p.nextBefore);
      })
      .catch(() => setOrders([]));
  }, []);

  // Older orders load a page at a time, so opening this page reads only the newest 50.
  const loadOlder = () => {
    if (next === null || loadingMore) return;
    setLoadingMore(true);
    getOrders(next)
      .then((p) => {
        const seen = new Set((orders ?? []).map((o) => o.id));
        const fresh = p.orders.filter((o) => o.id === undefined || !seen.has(o.id));
        setOrders([...(orders ?? []), ...fresh]);
        // A server without paging sends the same page again: stop there.
        setNext(fresh.length ? p.nextBefore : null);
      })
      .catch(() => setNext(null))
      .finally(() => setLoadingMore(false));
  };

  // Group by day, newest first.
  const days = useMemo(() => {
    const out: { day: string; items: Order[] }[] = [];
    for (const o of (orders ?? []).filter((o) => side === "ALL" || o.side === side)) {
      const day = o.time ? new Date(o.time).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "long", year: "numeric" }) : "Earlier";
      const last = out[out.length - 1];
      if (last?.day === day) last.items.push(o);
      else out.push({ day, items: [o] });
    }
    return out;
  }, [orders, side]);

  return (
    <Page className="max-w-3xl">
      <PageTitle>Order history</PageTitle>
      <div className="mb-6 flex items-center justify-between gap-3">
        <Segmented
          label="Filter orders"
          value={side}
          onChange={setSide}
          options={[
            { value: "ALL", label: "All" },
            { value: "BUY", label: "Bought" },
            { value: "SELL", label: "Sold" },
          ]}
        />
        {!!orders?.length && (
          <Button variant="secondary" size="sm" onClick={exportCsv} disabled={exporting} aria-label="Download CSV of your orders">
            <Download className="h-4 w-4" />
            {exporting ? "Saving…" : "CSV"}
          </Button>
        )}
      </div>
      <WaitingOrders />
      {!orders ? (
        <RowSkeleton rows={8} />
      ) : days.length ? (
        <div className="space-y-8">
          {days.map((g) => (
            <section key={g.day}>
              <h2 className="text-sm text-muted-foreground pb-2 border-b border-border">{g.day}</h2>
              {g.items.map((o, i) => (
                <OrderRow key={o.id ?? i} order={o} />
              ))}
            </section>
          ))}
          {next !== null && (
            <Button variant="secondary" className="w-full" onClick={loadOlder} disabled={loadingMore}>
              {loadingMore ? "Loading…" : "Show older orders"}
            </Button>
          )}
        </div>
      ) : (
        <Empty title="No orders yet" body="When you buy or sell, each trade shows up here." action="Explore stocks" href="/stocks" />
      )}
    </Page>
  );
}

export default function OrdersPage() {
  return (
    <RequireLogin>
      <OrdersPageInner />
    </RequireLogin>
  );
}
