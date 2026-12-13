"use client";
import { AutoHeight } from "@/app/components/ds/AutoHeight";
import { track } from "@/app/lib/analytics";
import { useEffect, useState } from "react";
import { Page, PageTitle } from "@/app/components/ds/Section";
import { Segmented } from "@/app/components/ds/Segmented";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { LoadError } from "@/app/components/ds/LoadError";
import { getMoversByCap, type CapBucket, type MoversByCap } from "@/app/lib/api";

// The server sends up to 10 per list; the skeleton holds space for exactly that many.
const ROWS = 10;

export default function TopMoversPage() {
  const [data, setData] = useState<MoversByCap | null>(null);
  const [cap, setCap] = useState<CapBucket>("large");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setFailed(false);
    getMoversByCap().then(setData).catch(() => setFailed(true));
  }, [attempt]);

  const col = (title: string, tone: string, list?: any[]) => (
    <section className="min-w-0">
      <h2 className={`font-display text-xl font-semibold mb-2 ${tone}`}>{title}</h2>
      {!data ? <RowSkeleton rows={ROWS} /> : list?.length ? list.slice(0, ROWS).map((m) => <StockRow key={m.symbol} {...m} />) : <p className="text-muted-foreground py-4">Nothing yet today.</p>}
    </section>
  );

  return (
    <Page>
      <PageTitle>Top movers</PageTitle>
      <Segmented
        className="mb-8"
        label="Company size"
        value={cap}
        onChange={(c) => {
          track("movers-cap", { cap: c });
          setCap(c);
        }}
        options={[
          { value: "large", label: "Large cap" },
          { value: "mid", label: "Mid cap" },
          { value: "small", label: "Small cap" },
        ]}
      />
      {failed && !data ? (
        <LoadError what="today's movers" onRetry={() => setAttempt((n) => n + 1)} />
      ) : (
        <AutoHeight>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12">
            {col("Gainers", "text-positive", data?.gainers[cap])}
            {col("Losers", "text-negative", data?.losers[cap])}
          </div>
        </AutoHeight>
      )}
    </Page>
  );
}
