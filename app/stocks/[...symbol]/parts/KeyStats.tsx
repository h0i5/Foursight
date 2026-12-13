"use client";
import { useEffect, useState } from "react";
import { getCompany, getDelivery, type Company, type Delivery, type Quote } from "@/app/lib/api";
import { Section } from "@/app/components/ds/Section";
import { StatGrid, StatGridSkeleton } from "@/app/components/ds/StatGrid";
import { croreCap } from "@/app/lib/format";

/** Cells the skeleton shows: all seven, as most stocks people open have. */
const SKELETON_CELLS = 7;
/** How far ahead a results date shows beside the heading. */
const RESULTS_WITHIN_DAYS = 45;

const unavailable: Company = {
  available: false,
  industry: null,
  index: null,
  lotSize: null,
  shares: null,
  ttmEps: null,
  dividendsPastYear: null,
  upcoming: [],
};

/** Company data and the latest session's delivery, together. */
export type KeyStatsData = { company: Company; delivery: Delivery | null };

/**
 * A stock's company data and delivery, fetched once per symbol. Both are asked for at once
 * and arrive together, so the grid draws once with every cell it will have.
 */
export function useCompany(symbol: string) {
  const [state, setState] = useState<KeyStatsData | null>(null);
  useEffect(() => {
    if (!symbol) return;
    let live = true;
    Promise.all([
      getCompany(symbol).catch(() => unavailable),
      getDelivery(symbol).then((d) => d.delivery).catch(() => null),
    ]).then(([company, delivery]) => live && setState({ company, delivery }));
    return () => {
      live = false;
    };
  }, [symbol]);
  return state;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayNumber = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000;

/** "Results today", "Results tomorrow" or "Results on 15 Jan", when results are due within 45 days (IST). */
export function resultsLine(upcoming: Company["upcoming"], now = new Date()) {
  const today = dayNumber(now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
  const next = upcoming.find((e) => e.kind === "results" && /^\d{4}-\d{2}-\d{2}/.test(e.date) && dayNumber(e.date) >= today);
  if (!next) return null;
  const days = dayNumber(next.date) - today;
  if (days > RESULTS_WITHIN_DAYS) return null;
  if (days === 0) return "Results today";
  if (days === 1) return "Results tomorrow";
  return `Results on ${Number(next.date.slice(8, 10))} ${MONTHS[Number(next.date.slice(5, 7)) - 1]}`;
}

const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/**
 * Market cap, P/E, dividend yield, delivery, sector, index and F&O lot, at the live price.
 * Cells with nothing to show are left out; with nothing at all, so is the section. It sits
 * near the end of Overview, with only Peers below, which loads after it.
 */
export function KeyStats({ data, quote }: { data: KeyStatsData | null; quote: Quote | null }) {
  if (!data || !quote) {
    return (
      <Section title="Key stats">
        <StatGridSkeleton count={SKELETON_CELLS} cols={3} />
      </Section>
    );
  }
  const { company, delivery } = data;
  const ltp = quote.ltp;
  const items: { label: string; value: string }[] = [];
  if (company.shares && ltp > 0) items.push({ label: "Market cap", value: croreCap((company.shares * ltp) / 1e7) });
  if (company.ttmEps && company.ttmEps > 0 && ltp > 0) items.push({ label: "P/E", value: (ltp / company.ttmEps).toFixed(1) });
  if (company.dividendsPastYear && company.dividendsPastYear > 0 && ltp > 0)
    items.push({ label: "Dividend yield", value: ((company.dividendsPastYear / ltp) * 100).toFixed(2) + "%" });
  if (delivery) items.push({ label: "Delivery", value: delivery.percent.toFixed(1) + "%" });
  if (company.industry) items.push({ label: "Sector", value: company.industry });
  if (company.index) items.push({ label: "Index", value: company.index });
  if (company.lotSize && company.lotSize > 0) items.push({ label: "F&O lot", value: `${inr0.format(company.lotSize)} shares` });
  if (!items.length) return null;
  const results = resultsLine(company.upcoming);
  return (
    <Section title="Key stats" aside={results ? <span className="text-sm text-muted-foreground">{results}</span> : undefined}>
      <StatGrid items={items} cols={3} />
    </Section>
  );
}
