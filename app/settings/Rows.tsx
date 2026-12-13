"use client";
import { ChevronRight } from "@/app/components/ds/icons";
import { cn } from "@/app/lib/utils";

/** Every settings row is this height, so the skeleton and the loaded page line up. */
export const ROW = "min-h-[60px] py-2";

/** A group of rows under a heading, divided by hairlines; no boxes. */
export function Group({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className={cn(id && "scroll-mt-24")}>
      <h2 className="font-display text-xl font-semibold tracking-tight mb-1">{title}</h2>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

/**
 * One line: a label on the left and its value on the right. With onClick the whole row
 * opens what's behind it and ends in a chevron; otherwise a control can sit at the end.
 */
export function Row({
  label,
  value,
  icon,
  onClick,
  children,
}: {
  label: React.ReactNode;
  value?: React.ReactNode;
  icon?: React.ReactNode;
  onClick?: () => void;
  children?: React.ReactNode;
}) {
  const inner = (
    <>
      {icon}
      <span className="row-label min-w-0 flex-1 truncate text-left text-[15px] font-medium transition-colors">{label}</span>
      {value != null && <span className="min-w-0 shrink truncate text-[15px] text-muted-foreground">{value}</span>}
      {onClick ? <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" /> : children}
    </>
  );
  const cls = cn("flex w-full items-center gap-3", ROW);
  if (!onClick) return <div className={cls}>{inner}</div>;
  return (
    <button type="button" onClick={onClick} className={cn(cls, "[&:hover_.row-label]:text-brand focus-visible:outline-none focus-visible:[&_.row-label]:text-brand")}>
      {inner}
    </button>
  );
}
