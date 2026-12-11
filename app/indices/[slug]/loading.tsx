import { Skeleton } from "@/app/components/ds/Skeleton";
import { wrap } from "@/app/components/ds/Section";

export default function Loading() {
  return (
    <div className={`${wrap} pt-6 md:pt-10`}>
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
