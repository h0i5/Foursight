"use client";
import { RequireLogin } from "@/app/components/ds/RequireLogin";
import { useEffect, useMemo, useState } from "react";
import { Page, PageTitle } from "@/app/components/ds/Section";
import { Segmented } from "@/app/components/ds/Segmented";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { Empty } from "@/app/components/ds/Empty";
import { getAccount, type Order } from "@/app/lib/api";
import { OrderRow } from "../OrderRow";

function OrdersPageInner() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [side, setSide] = useState<"ALL" | "BUY" | "SELL">("ALL");
  useEffect(() => {
    getAccount().then((a) => setOrders(a.orders)).catch(() => setOrders([]));
  }, []);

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
      <Segmented
        className="mb-6"
        label="Filter orders"
        value={side}
        onChange={setSide}
        options={[
          { value: "ALL", label: "All" },
          { value: "BUY", label: "Bought" },
          { value: "SELL", label: "Sold" },
        ]}
      />
      {!orders ? (
        <RowSkeleton rows={8} />
      ) : days.length ? (
        <div className="space-y-8">
          {days.map((g) => (
            <section key={g.day}>
              <h2 className="text-sm text-muted-foreground pb-2 border-b border-border">{g.day}</h2>
              {g.items.map((o, i) => (
                <OrderRow key={i} order={o} />
              ))}
            </section>
          ))}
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
