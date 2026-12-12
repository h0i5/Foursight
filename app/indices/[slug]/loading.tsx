import { Skeleton } from "@/app/components/ds/Skeleton";
import { wrap } from "@/app/components/ds/Section";

// Shown for a moment while the page's code loads. At least a screen tall, so the footer starts
// below the fold and doesn't jump down when the page, which is taller, replaces it.
export default function Loading() {
  return (
    <div className={`${wrap} pt-6 md:pt-10 min-h-svh`}>
      <div>
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-muted animate-pulse" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-12 w-56 mt-6" />
        <Skeleton className="h-4 w-40 mt-4" />
        <div className="h-[320px] mt-8 bg-muted/50 animate-pulse" />
      </div>
    </div>
  );
}
