"use client";
import { ShareholdingView } from "@/app/stocks/[...symbol]/parts/Shareholding";

/** What the live Shareholding tab shows today, on the same figures. */
export function Now() {
  return (
    <ShareholdingView
      symbol="RELIANCE"
      state={{
        available: true,
        quarters: [
          { date: "2026-09-30", promoter: 50.44, fii: 16.67, dii: 21.72, mf: 10.31, others: 11.17 },
          { date: "2026-06-30", promoter: 50.48, fii: 17.2, dii: 21.19, mf: 10.11, others: 11.13 },
        ],
      }}
    />
  );
}
