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
 * Phones scroll them sideways. From 768px up they never leave an empty cell: Nifty 50 and Sensex
 * lead as two wide cards with a taller line, and the other three share the row under them.
 * `layout="row"` (full-width pages) puts all five in one row from 1024px up instead.
 * `indices` null means still loading; `days` holds each index's line once it arrives.
 */
export function IndexCards({
  indices,
  days,
  layout = "lead",
  className,
}: {
  indices: IndexQuote[] | null;
  days: Partial<Record<IndexId, Point[]>>;
  layout?: "lead" | "row";
  className?: string;
}) {
  const card =
    "relative overflow-hidden w-[168px] shrink-0 snap-start md:w-auto rounded-[20px] border border-border p-4 pb-0";
  const row = layout === "row";
  const foot = "-mx-4 mt-auto flex flex-col";
  // Six tracks: the lead pair spans three each, and the rest share the next row evenly, so a
  // missing index never leaves an empty cell. Full-width pages put every card in one row from 1024px.
  const n = indices?.length ?? 5;
  const restSpan = ({ 1: "md:col-span-6", 2: "md:col-span-3", 3: "md:col-span-2" } as Record<number, string>)[n - 2] ?? "md:col-span-2";
  const leadSpan = n === 1 ? "md:col-span-6" : "md:col-span-3";
  const rowCols = (["", "lg:grid-cols-1", "lg:grid-cols-2", "lg:grid-cols-3", "lg:grid-cols-4", "lg:grid-cols-5"] as const)[Math.min(n, 5)];
  const grid = cn("md:grid-cols-6", row && rowCols);
  const span = (lead: boolean) => cn(lead ? leadSpan : restSpan, row && "lg:col-span-1");
  // Classes that apply only while a card is one of the wide pair.
  const wide = (lead: boolean, on: string, off: string) => (lead ? cn(on, row && off) : "");
  const big = (lead: boolean) => wide(lead, "md:text-[22px]", "lg:text-lg lg:leading-tight");
  const tall = (lead: boolean) => wide(lead, "md:h-16", "lg:h-11");
  const dot = (lead: boolean) => wide(lead, "md:h-8 md:w-8", "lg:h-7 lg:w-7");
  return (
    <div
      className={cn(
        "-mx-4 px-4 sm:-mx-6 sm:px-6 overflow-x-auto overscroll-x-contain no-scrollbar snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 md:mx-0 md:px-0 md:overflow-visible",
        className,
      )}
    >
      <div className={cn("flex gap-3 w-max md:w-auto md:grid", grid)}>
        {(indices ?? Array.from({ length: 5 }, () => null)).map((ix, i) => {
          const info = ix ? indexByName(ix.name) : undefined;
          const lead = i < 2;
          return ix ? (
            <Link
              key={ix.name}
              href={indexHref(ix.name) ?? "/stocks"}
              className={cn(card, span(lead), "flex flex-col gap-3 hover:bg-muted/50 transition-colors")}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {info &&
                  (lead ? (
                    <>
                      <span className={cn("inline-flex md:hidden", row && "lg:inline-flex")}>
                        <IndexIcon info={info} size={28} />
                      </span>
                      <span className={cn("hidden md:inline-flex", row && "lg:hidden")}>
                        <IndexIcon info={info} size={32} />
                      </span>
                    </>
                  ) : (
                    <IndexIcon info={info} size={28} />
                  ))}
                <span className="text-sm text-muted-foreground truncate">{ix.name}</span>
              </span>
              <span className="block">
                <span className={cn("block num text-lg font-semibold leading-tight", big(lead))}>{price(ix.value)}</span>
                <Change change={ix.change} changePct={ix.changePct} mode="pct" className="block text-sm" />
              </span>
              <span className={foot}>
                {info && !days[info.id] ? (
                  <Skeleton className={cn("h-11 w-full rounded-none", tall(lead))} />
                ) : (
                  <Spark
                    points={info ? days[info.id] : []}
                    up={ix.change >= 0}
                    height={44}
                    floor={10}
                    fluid
                    className={tall(lead)}
                  />
                )}
              </span>
            </Link>
          ) : (
            // The same boxes and line heights as a loaded card, so nothing moves when data arrives.
            <div key={i} aria-hidden className={cn(card, span(lead), "flex flex-col gap-3")}>
              <span className="flex items-center gap-2.5 min-w-0">
                <span className={cn("h-7 w-7 shrink-0 rounded-full bg-muted animate-pulse", dot(lead))} />
                <SkeletonText className="text-sm flex-1" bar="w-16" />
              </span>
              <span className="block">
                <SkeletonText className={cn("num text-lg font-semibold leading-tight", big(lead))} bar="w-24" />
                <SkeletonText className="text-sm" bar="w-12" />
              </span>
              <span className={foot}>
                <Skeleton className={cn("h-11 w-full rounded-none", tall(lead))} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
