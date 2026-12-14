import { cn } from "@/app/lib/utils";
import { LogoMark } from "./Logo";
import { riseAt } from "./rise";

/**
 * The one look for screens that stand between pages: signing in or out, a page that isn't
 * there, a page that crashed. Same as the offline page (public/offline.html): the logo,
 * a heading, one line, then either the actions or a calm spinner.
 *
 * The actions row and the spinner share one slot at least a button tall, so moving from
 * "busy" to a result never shifts the heading. Buttons wrap when large text needs it.
 */
export function StatusScreen({
  title,
  body,
  busy = false,
  actions,
  eyebrow,
  rise = false,
  className,
}: {
  title: string;
  body?: string;
  busy?: boolean;
  actions?: React.ReactNode;
  /** A small line above the heading, like "404". */
  eyebrow?: string;
  /** Rise in on load like /agents. Only for screens that stand still, like the 404. */
  rise?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn("px-4 py-20 md:py-28 grid place-items-center text-center", className)}
      role={busy ? "status" : undefined}
      aria-live={busy ? "polite" : undefined}
    >
      <div className="w-full max-w-sm">
        <div className={cn(rise && "rise-in")} style={rise ? riseAt(0) : undefined}>
          <LogoMark size={48} className="mx-auto" />
        </div>
        {eyebrow && (
          <p className={cn("mt-6 text-sm text-muted-foreground num", rise && "rise-in")} style={rise ? riseAt(1) : undefined}>
            {eyebrow}
          </p>
        )}
        <h1 className={cn("font-display text-3xl font-semibold tracking-tight", eyebrow ? "mt-1" : "mt-6", rise && "rise-in")} style={rise ? riseAt(2) : undefined}>
          {title}
        </h1>
        {body && (
          <p className={cn("text-muted-foreground mt-3", rise && "rise-in")} style={rise ? riseAt(3) : undefined}>
            {body}
          </p>
        )}
        <div className={cn("mt-8 min-h-11 flex flex-wrap items-center justify-center gap-3", rise && "rise-in")} style={rise ? riseAt(4) : undefined}>
          {busy ? (
            <span aria-hidden className="h-5 w-5 rounded-full border-2 border-muted border-t-brand animate-spin" />
          ) : (
            actions
          )}
        </div>
      </div>
    </div>
  );
}
