import { cn } from "@/app/lib/utils";

/*
 * Skeletons. The rule: a skeleton is the real component's loading state, the same size as what
 * replaces it, so nothing moves when data arrives (scripts/load-check.mjs reports anything that
 * moves while a page loads).
 *
 * - For text, use <SkeletonText> with the real text's classes (text-sm, num font-semibold, …).
 *   The bar sits inside a line box of that font size and line height, so it is exactly one line.
 * - For a list of stock rows, use <RowSkeleton rows={n}> with the number of rows the list will
 *   show. A block whose height depends on the account (holdings, watchlist) goes in a <Hold>,
 *   which keeps the height it had last time (see Hold.tsx).
 * - Anything that only appears after data loads (a section, a bar) gets a placeholder of its own
 *   size while loading, not nothing.
 */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-full bg-muted", className)} />;
}

/**
 * One line of text that hasn't loaded. `className` takes the real text's classes, so the line is
 * the same height; `bar` sets the bar's width.
 */
export function SkeletonText({ className, bar = "w-24" }: { className?: string; bar?: string }) {
  return (
    <span aria-hidden className={cn("block", className)}>
      <span className={cn("inline-block align-middle h-[0.75em] max-w-full animate-pulse rounded-full bg-muted", bar)} />
    </span>
  );
}

/** A loading stock row: the same box, avatar and line boxes as <StockRow>. */
export function StockRowSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex items-center gap-3 py-3 -mx-3 px-3", className)}>
      <span className="h-10 w-10 shrink-0 rounded-full bg-muted animate-pulse" />
      <div className="min-w-0 flex-1">
        <SkeletonText className="font-semibold" bar="w-20" />
        <SkeletonText className="text-sm" bar="w-36" />
      </div>
      <div className="shrink-0 flex flex-col items-end">
        <SkeletonText className="num font-semibold" bar="w-20" />
        <SkeletonText className="text-sm" bar="w-12" />
      </div>
    </div>
  );
}

/** Row height of <StockRow>: 12px padding, a 24px line and a 20px line, 12px padding. */
export const ROW_PX = 68;

/**
 * `rows` loading stock rows. With `hold`, the id of the <Hold> around it, the rows fill the height
 * that list had last time, and `rows` is only the count for a first visit.
 */
export function RowSkeleton({ rows = 5, hold, className }: { rows?: number; hold?: string; className?: string }) {
  const count = hold ? Math.max(rows, 12) : rows;
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(hold && "overflow-hidden", className)}
      style={hold ? { maxHeight: `var(--hold-${hold}, ${rows * ROW_PX}px)` } : undefined}
    >
      {Array.from({ length: count }).map((_, i) => (
        <StockRowSkeleton key={i} />
      ))}
    </div>
  );
}
