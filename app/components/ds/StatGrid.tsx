import { cn } from "@/app/lib/utils";
import { SkeletonText } from "./Skeleton";

/**
 * Label and value pairs laid out in columns with hairlines between rows. No boxes.
 * Three items sit three across on phones too, so no row is left with an empty cell.
 */
export function StatGrid({ items, cols = 4, className }: { items: { label: string; value: React.ReactNode }[]; cols?: 2 | 3 | 4; className?: string }) {
  return (
    <dl
      className={cn(
        items.length === 3 ? "grid grid-cols-3 gap-x-4 md:gap-x-8" : "grid grid-cols-2 gap-x-8",
        cols === 3 && "md:grid-cols-3",
        cols === 4 && "md:grid-cols-4",
        className
      )}
    >
      {items.map((it) => (
        <div key={it.label} className="py-3.5 border-b border-border">
          <dt className="text-sm text-muted-foreground">{it.label}</dt>
          <dd className="num font-semibold mt-1">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** StatGrid while its values load: `count` cells of the same boxes and line heights. */
export function StatGridSkeleton({ count, cols = 4, className }: { count: number; cols?: 2 | 3 | 4; className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        count === 3 ? "grid grid-cols-3 gap-x-4 md:gap-x-8" : "grid grid-cols-2 gap-x-8",
        cols === 3 && "md:grid-cols-3",
        cols === 4 && "md:grid-cols-4",
        className
      )}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="py-3.5 border-b border-border">
          <SkeletonText className="text-sm" bar="w-20" />
          <SkeletonText className="num font-semibold mt-1" bar="w-24" />
        </div>
      ))}
    </div>
  );
}
