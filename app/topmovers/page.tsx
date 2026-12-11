"use client";
import { useEffect, useState } from "react";
import { Page, PageTitle } from "@/app/components/ds/Section";
import { Segmented } from "@/app/components/ds/Segmented";
import { StockRow } from "@/app/components/ds/StockRow";
import { RowSkeleton } from "@/app/components/ds/Skeleton";
import { getMoversByCap, type CapBucket, type MoversByCap } from "@/app/lib/api";

export default function TopMoversPage() {
  const [data, setData] = useState<MoversByCap | null>(null);
  const [cap, setCap] = useState<CapBucket>("large");
  useEffect(() => {
    getMoversByCap().then(setData).catch(() => {});
  }, []);

  const col = (title: string, tone: string, list?: any[]) => (
    <section className="min-w-0">
      <h2 className={`font-display text-xl font-semibold mb-2 ${tone}`}>{title}</h2>
      {!data ? <RowSkeleton rows={8} /> : list?.length ? list.map((m) => <StockRow key={m.symbol} {...m} />) : <p className="text-muted-foreground py-4">Nothing to show yet today.</p>}
    </section>
  );

  return (
    <Page>
      <PageTitle>Top movers</PageTitle>
      <Segmented
        className="mb-8"
        label="Company size"
        value={cap}
        onChange={setCap}
        options={[
          { value: "large", label: "Large cap" },
          { value: "mid", label: "Mid cap" },
          { value: "small", label: "Small cap" },
        ]}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12">
        {col("Gainers", "text-positive", data?.gainers[cap])}
        {col("Losers", "text-negative", data?.losers[cap])}
      </div>
    </Page>
  );
}
