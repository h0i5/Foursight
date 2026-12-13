import { cn } from "@/app/lib/utils";
import { Button } from "./Button";

/** In place of a list that didn't load, so a failed request doesn't look like endless loading or an empty list. */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="py-10 text-center" role="alert">
      <p className="font-display text-lg font-semibold">We couldn&apos;t load {what}</p>
      <p className="text-muted-foreground mt-1.5">Check your connection and try again.</p>
      <Button variant="secondary" className="mt-5" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** One section that didn't load, with its own retry, so the rest of the page keeps working. */
export function RetryRow({ what, onRetry, className }: { what: string; onRetry: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex items-center justify-between gap-3 py-4", className)}>
      <p className="min-w-0 text-muted-foreground">{what} didn&apos;t load.</p>
      <Button size="sm" variant="secondary" className="shrink-0" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
