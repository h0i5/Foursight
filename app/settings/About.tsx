"use client";
import Link from "next/link";
import { ChevronRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { COLUMNS, DISCLAIMER, LEGAL } from "@/app/components/footer/links";
import { Credit } from "@/app/components/footer/parts";
import { Group, ROW } from "./Rows";

const PICK = ["For agents", "Leaderboard", "GitHub", "Report a bug", "Credits"];

/** What the footer holds, for phones, where signed-in pages have no footer. */
export function About() {
  const links = [...COLUMNS.flatMap((c) => c.links).filter((l) => PICK.includes(l.label)), ...LEGAL];
  return (
    <div className="md:hidden flex flex-col gap-3">
      <Group title="About Foursight">
        {links.map((l) => {
          const cls = cn("flex w-full items-center gap-3 [&:hover_.row-label]:text-brand", ROW);
          const inner = (
            <>
              <span className="row-label flex-1 text-[15px] font-medium transition-colors">{l.label}</span>
              {l.external ? <ArrowUpRight aria-hidden className="size-4 text-muted-foreground" /> : <ChevronRight aria-hidden className="size-4 text-muted-foreground" />}
            </>
          );
          return l.external ? (
            <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
          ) : (
            <Link key={l.label} href={l.href} className={cls}>{inner}</Link>
          );
        })}
      </Group>
      <p className="text-[13px] text-muted-foreground">
        <Credit /> · {DISCLAIMER}
      </p>
    </div>
  );
}
