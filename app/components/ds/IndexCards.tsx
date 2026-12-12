import Link from "next/link";
import type { IndexQuote, Point } from "@/app/lib/api";
import { indexByName, indexHref, type IndexId } from "@/app/lib/indices";
import { price } from "@/app/lib/format";
import { cn } from "@/app/lib/utils";
import { Spark } from "@/app/components/landing/Spark";
import { Change } from "./Change";
import { IndexIcon } from "./IndexIcon";
import { Skeleton, SkeletonText } from "./Skeleton";

/**
 * The indices as small cards: logo and name, level and day change, and today's line, which runs
 * edge to edge along the card's foot with its glow down to the bottom edge.
 * Phones scroll them sideways; from 768px up they sit in a grid, `cols` columns wide.
 * `indices` null means still loading; `days` holds each index's line once it arrives.
 */
export function IndexCards({
  indices,
  days,
  cols = "md:grid-cols-3",
  className,
}: {
  indices: IndexQuote[] | null;
  days: Partial<Record<IndexId, Point[]>>;
  cols?: string;
  className?: string;
}) {
  const card =
    "relative overflow-hidden w-[168px] shrink-0 snap-start md:w-auto rounded-[20px] border border-border p-4 pb-0";
  const foot = "-mx-4 mt-auto";
  return (
    <div
      className={cn(
        "-mx-4 px-4 sm:-mx-6 sm:px-6 overflow-x-auto overscroll-x-contain no-scrollbar snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 md:mx-0 md:px-0 md:overflow-visible",
        className,
      )}
    >
      <div className={cn("flex gap-3 w-max md:w-auto md:grid", cols)}>
        {(indices ?? Array.from({ length: 5 }, () => null)).map((ix, i) => {
          const info = ix ? indexByName(ix.name) : undefined;
          return ix ? (
            <Link
              key={ix.name}
              href={indexHref(ix.name) ?? "/stocks"}
              className={cn(card, "flex flex-col gap-3 hover:bg-muted/50 transition-colors")}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {info && <IndexIcon info={info} size={28} />}
                <span className="text-sm text-muted-foreground truncate">{ix.name}</span>
              </span>
              <span className="block">
                <span className="block num text-lg font-semibold leading-tight">{price(ix.value)}</span>
                <Change change={ix.change} changePct={ix.changePct} mode="pct" className="text-sm" />
              </span>
              <span className={cn(foot, "block")}>
                {info && !days[info.id] ? (
                  <Skeleton className="h-11 w-full rounded-none" />
                ) : (
                  <Spark points={info ? days[info.id] : []} up={ix.change >= 0} height={44} floor={10} fluid />
                )}
              </span>
            </Link>
          ) : (
            // The same boxes and line heights as a loaded card, so nothing moves when data arrives.
            <div key={i} aria-hidden className={cn(card, "flex flex-col gap-3")}>
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="h-7 w-7 shrink-0 rounded-full bg-muted animate-pulse" />
                <SkeletonText className="text-sm flex-1" bar="w-16" />
              </span>
              <span className="block">
                <SkeletonText className="num text-lg font-semibold leading-tight" bar="w-24" />
                <SkeletonText className="text-sm" bar="w-12" />
              </span>
              <span className={cn(foot, "block")}>
                <Skeleton className="h-11 w-full rounded-none" />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
