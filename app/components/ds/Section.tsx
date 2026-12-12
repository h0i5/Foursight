import { cn } from "@/app/lib/utils";
import Link from "next/link";

/** A titled section. No box around it: space and the heading do the grouping. */
export function Section({ title, action, href, aside, children, className }: { title: string; action?: string; href?: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0", className)}>
      <div className={cn("flex justify-between gap-4 mb-3", aside ? "items-end" : "items-center")}>
        <h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>
        {aside}
        {action && href && (
          <Link href={href} className="hit text-sm font-semibold text-brand hover:underline underline-offset-4">
            {action}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight">{children}</h1>
      {sub && <p className="mt-2 text-muted-foreground">{sub}</p>}
    </div>
  );
}

/**
 * The one page width and side gutter. The nav bar, every page and the footer use it, so
 * their left and right edges line up at every screen size.
 */
export const wrap = "w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8";

export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn(wrap, "pt-6 md:pt-10")}>
      <div className={className}>{children}</div>
    </div>
  );
}
