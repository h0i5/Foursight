import { cn } from "@/app/lib/utils";
import { LogoMark } from "./Logo";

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
  className,
}: {
  title: string;
  body?: string;
  busy?: boolean;
  actions?: React.ReactNode;
  /** A small line above the heading, like "404". */
  eyebrow?: string;
  className?: string;
}) {
  return (
    <div
      className={cn("px-4 py-20 md:py-28 grid place-items-center text-center", className)}
      role={busy ? "status" : undefined}
      aria-live={busy ? "polite" : undefined}
    >
      <div className="w-full max-w-sm">
        <LogoMark size={48} className="mx-auto" />
        {eyebrow && <p className="mt-6 text-sm text-muted-foreground num">{eyebrow}</p>}
        <h1 className={cn("font-display text-3xl font-semibold tracking-tight", eyebrow ? "mt-1" : "mt-6")}>{title}</h1>
        {body && <p className="text-muted-foreground mt-3">{body}</p>}
        <div className="mt-8 min-h-11 flex flex-wrap items-center justify-center gap-3">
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
