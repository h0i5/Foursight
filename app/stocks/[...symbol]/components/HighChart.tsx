import { useEffect, useState } from "react";
import DailyChart from "./charts/DailyChart";
import { getCharts, isAbort, type ChartPoint } from "@/app/lib/api";
import WeeklyChart from "./charts/WeeklyChart";
import MonthlyChart from "./charts/MonthlyChart";
import YearlyChart from "./charts/YearlyChart";

const TABS = [
  { key: "DAILY", label: "1D" },
  { key: "WEEKLY", label: "1W" },
  { key: "MONTHLY", label: "1M" },
  { key: "YEARLY", label: "1Y" },
];

export default function HighChart(props: any) {
  // A plain string, so the effect below runs once per symbol rather than on
  // every render (an array prop is a new object each time).
  const raw = Array.isArray(props.symbol) ? props.symbol[0] : props.symbol;
  const symbol: string = raw ? decodeURIComponent(String(raw)) : "";
  const [display, setDisplay] = useState("DAILY");
  const [dailyCandlesData, setDailyCandlesData] = useState<[number, number][]>([]);
  const [weeklyCandlesData, setWeeklyCandlesData] = useState<[number, number][]>([]);
  const [monthlyCandlesData, setMonthlyCandlesData] = useState<[number, number][]>([]);
  const [yearlyCandlesData, setYearlyCandlesData] = useState<[number, number][]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // The chart components take [seconds, price] rows.
    const rows = (points: ChartPoint[]) => points.map((p): [number, number] => [p.time / 1000, p.price]);
    if (!symbol) return;
    const controller = new AbortController();
    setLoading(true);
    getCharts(symbol, { signal: controller.signal })
      .then((charts) => {
        setDailyCandlesData(rows(charts["1D"]));
        setWeeklyCandlesData(rows(charts["1W"]));
        setMonthlyCandlesData(rows(charts["1M"]));
        setYearlyCandlesData(rows(charts["1Y"]));
      })
      .catch((err) => {
        if (isAbort(err)) return;
        console.error(err);
        setDailyCandlesData([]);
        setWeeklyCandlesData([]);
        setMonthlyCandlesData([]);
        setYearlyCandlesData([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    // A newer symbol's request replaces this one, so old data can't land late.
    return () => controller.abort();
  }, [symbol]);

  return (
    <div>
      <div className="border-t border-dashed border-border pt-4 mb-5 flex items-center justify-between">
        <span className="text-xs font-mono text-muted-foreground tracking-wider">CHART</span>
        <div className="flex gap-1">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setDisplay(tab.key)}
              className={`px-3 py-1 text-xs font-mono border transition-colors ${
                display === tab.key
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-foreground border-border hover:bg-muted"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="border border-border bg-card pt-4">
        {display === "DAILY" && <DailyChart data={dailyCandlesData} loading={loading} />}
        {display === "WEEKLY" && <WeeklyChart data={weeklyCandlesData} loading={loading} />}
        {display === "MONTHLY" && <MonthlyChart data={monthlyCandlesData} loading={loading} />}
        {display === "YEARLY" && <YearlyChart data={yearlyCandlesData} loading={loading} />}
      </div>
    </div>
  );
}
