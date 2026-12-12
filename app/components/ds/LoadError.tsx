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
