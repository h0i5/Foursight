"use client";
import Link from "next/link";
import { SignedOut } from "@/app/components/auth/AuthState";
import { Section } from "@/app/components/ds/Section";
import { SkeletonText } from "@/app/components/ds/Skeleton";
import type { Point, Quote } from "@/app/lib/api";
import { pct, price, rupees } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";

/**
 * The past year at a glance, for everyone: where today's price sits between the year's low
 * and high, and what ₹10,000 put in a year ago would be worth now. Logged out, it ends
 * with a way to try it with practice money (laptops have that beside the chart already).
 */
export function PastYear({ year, quote }: { year: Point[] | undefined; quote: Quote | null }) {
  if (!quote || !year || year.length < 20) return null;
  // The year's closes, plus today's own low and high, which the closes can miss.
  const closes = year.map((p) => p[1]).filter((v) => v > 0);
  const low = Math.min(...closes, quote.low || Infinity);
  const high = Math.max(...closes, quote.high || 0);
  const start = closes[0];
  if (!start || high <= low) return null;
  const at = Math.min(100, Math.max(0, ((quote.ltp - low) / (high - low)) * 100));
  const growth = (quote.ltp / start - 1) * 100;
  const worth = 10_000 * (quote.ltp / start);

  return (
    <Section title="Past year">
      <div className="flex justify-between text-sm text-muted-foreground mb-2">
        <span>
          52-week low <span className="num text-foreground">₹{price(low)}</span>
        </span>
        <span>
          High <span className="num text-foreground">₹{price(high)}</span>
        </span>
      </div>
      <div className="relative h-1.5 bg-muted">
        <div className="absolute inset-y-0 left-0 bg-brand/40" style={{ width: `${at}%` }} />
        <span className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 bg-brand" style={{ left: `${at}%` }} />
      </div>
      <p className="mt-6 text-muted-foreground">
        <span className="num text-foreground">₹10,000</span> here a year ago would be{" "}
        <span className="num font-semibold text-foreground">{rupees(worth)}</span> today,{" "}
        <span className={cn("num", growth >= 0 ? "text-positive" : "text-negative")}>{pct(growth)}</span>.
      </p>
      <SignedOut>
        <Link href="/signup" className="lg:hidden mt-2 inline-block font-semibold text-brand">
          Try it with ₹2.5 lakh of practice money
        </Link>
      </SignedOut>
    </Section>
  );
}

/** Past year while the prices load: the same heading, line, bar and sentence. */
export function PastYearSkeleton() {
  return (
    <Section title="Past year">
      <div aria-hidden>
        <div className="flex justify-between text-sm mb-2">
          <SkeletonText bar="w-32" />
          <SkeletonText bar="w-24" />
        </div>
        <div className="h-1.5 bg-muted" />
        <SkeletonText className="mt-6" bar="w-72" />
      </div>
    </Section>
  );
}
