"use client";
import { AutoHeight } from "@/app/components/ds/AutoHeight";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { useEffect, useMemo, useState } from "react";
import { Page, PageTitle } from "@/app/components/ds/Section";
import { Segmented } from "@/app/components/ds/Segmented";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { Hold } from "@/app/components/ds/Hold";
import { Empty } from "@/app/components/ds/Empty";
import { LoadError } from "@/app/components/ds/LoadError";
import { getOrders, type Order } from "@/app/lib/api";
import { Button } from "@/app/components/ds/Button";
import { OrderRow } from "../OrderRow";
import { WaitingOrders } from "../WaitingOrders";
import { ActionLabel } from "@/app/components/ds/ActionLabel";
import { toast } from "@/app/components/ds/Toast";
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
      .then((n) => toast.success({ title: `Saved ${n} ${n === 1 ? "order" : "orders"}` }))
      .catch(() => toast.error({ title: "Download didn't work", description: "Try again in a moment" }))
      .finally(() => setExporting(false));
  };
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setFailed(false);
    getOrders()
      .then((p) => {
        setOrders(p.orders);
        setNext(p.nextBefore);
      })
      // An error isn't "no orders yet": say so and offer another try.
      .catch(() => setFailed(true));
  }, [attempt]);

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
        {/* Kept in place, unseen, while orders load, so the row's height doesn't change. */}
        {(orders === null || orders.length > 0) && (
          <Button variant="secondary" size="sm" onClick={exportCsv} disabled={!orders} aria-busy={exporting || undefined} data-acting={exporting || undefined} aria-label="Download CSV of your orders" className={orders ? undefined : "invisible"}>
            <ActionLabel phase={exporting ? "busy" : "idle"}>
              <Download className="h-4 w-4" />
              CSV
            </ActionLabel>
          </Button>
        )}
      </div>
      <WaitingOrders side={side} />
      <AutoHeight>
      <Hold id="orders-list" ready={!!orders || failed} fallback={<RowSkeleton rows={8} hold="orders-list" />}>
      {failed && !orders ? (
        <LoadError what="your orders" onRetry={() => setAttempt((n) => n + 1)} />
      ) : !orders ? null : days.length ? (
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
      </Hold>
      </AutoHeight>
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
