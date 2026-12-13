"use client";
import { useEffect, useState } from "react";
import { Segmented } from "@/app/components/ds/Segmented";
import { Skeleton } from "@/app/components/ds/Skeleton";
import { Hold } from "@/app/components/ds/Hold";
import { SignedIn } from "@/app/components/auth/AuthState";
import { getLeaderboard, getMyRank, type LeaderPeriod, type Leaderboard, type LeaderRow, type MyRank } from "@/app/lib/api";
import { pct, signedRupees, tone } from "@/app/lib/format";
import { initials } from "@/app/lib/profile";
import { cn } from "@/app/lib/utils";

const ROW = "flex items-center gap-3 h-[60px]";
/** Rows shown before Show all; also the skeleton's count on a first visit. */
const FIRST = 25;

const ago = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function Row({ r, me }: { r: LeaderRow; me?: boolean }) {
  return (
    <li className={cn(ROW, me && "rounded-2xl bg-brand/[0.07] px-3 -mx-3")}>
      <span className={cn("w-8 shrink-0 text-right tabular-nums text-sm font-semibold", r.rank <= 3 ? "text-foreground" : "text-muted-foreground")}>{r.rank}</span>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/15 font-display text-[13px] font-semibold text-brand" aria-hidden>
        {initials(r.name)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{r.name}</span>
        <span className="block truncate text-[13px] text-muted-foreground">
          @{r.handle} · {r.trades} {r.trades === 1 ? "trade" : "trades"}
        </span>
      </span>
      <span className="text-right">
        <span className={cn("block tabular-nums text-[15px] font-semibold", tone(r.returnPct))}>{pct(r.returnPct)}</span>
        <span className="block tabular-nums text-[13px] text-muted-foreground">{signedRupees(r.pnlPaise / 100)}</span>
      </span>
    </li>
  );
}

/**
 * The top three as cards. Exactly as tall as the three rows they replace, dividers
 * included, so the board below and the saved height don't change.
 */
function Podium({ rows }: { rows: LeaderRow[] }) {
  return (
    <ol className="mb-3 grid h-[171px] grid-cols-3 gap-2 sm:gap-3">
      {rows.map((r) => (
        <li
          key={r.handle}
          className={cn(
            "flex min-w-0 flex-col items-center justify-center rounded-3xl px-2 text-center",
            r.rank === 1 ? "bg-brand/[0.08] ring-1 ring-brand/30" : "bg-muted/60",
          )}
        >
          <span className="relative">
            <span className="grid size-12 place-items-center rounded-full bg-brand/15 font-display text-[15px] font-semibold text-brand" aria-hidden>
              {initials(r.name)}
            </span>
            <span
              className={cn(
                "absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full text-[11px] font-bold tabular-nums ring-2 ring-background",
                r.rank === 1 ? "bg-brand text-brand-foreground" : "bg-foreground text-background",
              )}
            >
              {r.rank}
            </span>
          </span>
          <span className="mt-3 block w-full truncate text-[14px] font-medium">{r.name}</span>
          <span className="block w-full truncate text-[12px] text-muted-foreground">@{r.handle}</span>
          <span className={cn("mt-1.5 block tabular-nums text-[17px] font-semibold", tone(r.returnPct))}>{pct(r.returnPct)}</span>
        </li>
      ))}
    </ol>
  );
}

function RowsSkeleton({ hold }: { hold: string }) {
  return (
    <ul aria-hidden className="overflow-hidden" style={{ maxHeight: `var(--hold-${hold}, ${FIRST * 60}px)` }}>
      {Array.from({ length: FIRST }, (_, i) => (
        <li key={i} className={ROW}>
          <Skeleton className="h-3.5 w-8" />
          <Skeleton className="size-9 rounded-full" />
          <span className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-24" />
          </span>
          <Skeleton className="h-3.5 w-14" />
        </li>
      ))}
    </ul>
  );
}

/** Your own place, above the board. One fixed-height line whatever it says. */
function Mine({ period }: { period: LeaderPeriod }) {
  const [mine, setMine] = useState<MyRank | null>(null);
  useEffect(() => {
    let live = true;
    setMine(null);
    getMyRank(period)
      .then((m) => live && setMine(m))
      .catch(() => live && setMine({ ready: false, row: null }));
    return () => {
      live = false;
    };
  }, [period]);
  const text = !mine
    ? null
    : !mine.ready
      ? "Your place shows here once the first board is out."
      : mine.row
        ? null
        : mine.reason === "hidden"
          ? "You're hidden from leaderboards. You can change that in Settings."
          : `Make a trade this ${period} to get a place.`;
  return (
    <div className="mt-6 min-h-[60px] flex items-center">
      {!mine ? (
        <Skeleton className="h-3.5 w-56" />
      ) : mine.row ? (
        <ul className="w-full">
          <Row r={mine.row} me />
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{text}</p>
      )}
    </div>
  );
}

const podium = (rows: LeaderRow[]) => rows.length >= 4 && rows[0].rank === 1 && rows[1].rank === 2 && rows[2].rank === 3;

export function Board() {
  const [period, setPeriod] = useState<LeaderPeriod>("week");
  const [board, setBoard] = useState<Leaderboard | null | "error">(null);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let live = true;
    setBoard(null);
    setAll(false);
    getLeaderboard(period)
      .then((b) => live && setBoard(b))
      .catch(() => live && setBoard("error"));
    return () => {
      live = false;
    };
  }, [period]);

  const hold = `lb-${period}`;
  return (
    <div className="mt-8">
      <Segmented
        label="Period"
        value={period}
        onChange={setPeriod}
        options={[
          { value: "week", label: "This week" },
          { value: "month", label: "This month" },
        ]}
      />
      <SignedIn pending={<div className="mt-6 min-h-[60px]" />}>
        <Mine period={period} />
      </SignedIn>
      <div className="mt-4">
        <Hold id={hold} ready={board !== null} fallback={<RowsSkeleton hold={hold} />}>
          {board === "error" ? (
            <p className="py-14 text-center text-muted-foreground">The leaderboard didn&apos;t load. Refresh to try again.</p>
          ) : board && !board.ready ? (
            <div className="py-14 text-center">
              <p className="font-display text-lg font-semibold">The first board isn&apos;t out yet</p>
              <p className="mx-auto mt-1.5 max-w-sm text-muted-foreground">It comes out after the close on the next trading day, around 4 PM IST.</p>
            </div>
          ) : board && board.rows.length === 0 ? (
            <div className="py-14 text-center">
              <p className="font-display text-lg font-semibold">No trades yet this {period}</p>
              <p className="mx-auto mt-1.5 max-w-sm text-muted-foreground">Anyone who trades this {period} shows up after the next close.</p>
            </div>
          ) : board ? (
            <>
              {/* Ties can put more than one trader at a rank, so cards only when the top three are 1, 2 and 3. */}
              {podium(board.rows) && <Podium rows={board.rows.slice(0, 3)} />}
              <ol className="divide-y divide-border">
                {(all ? board.rows : board.rows.slice(0, FIRST)).slice(podium(board.rows) ? 3 : 0).map((r) => (
                  <Row key={r.handle} r={r} />
                ))}
              </ol>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted-foreground">
                <span>
                  {board.count} {board.count === 1 ? "trader" : "traders"}
                  {board.medianPct !== null && ` · middle return ${pct(board.medianPct)}`} · updated {ago(board.computedAt)}
                </span>
                {!all && board.rows.length > FIRST && (
                  <button type="button" onClick={() => setAll(true)} className="hit font-semibold text-brand hover:underline underline-offset-4">
                    Show all {board.rows.length}
                  </button>
                )}
              </div>
            </>
          ) : null}
        </Hold>
      </div>
    </div>
  );
}
