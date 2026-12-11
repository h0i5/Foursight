import { Skeleton } from "@/app/components/ds/Skeleton";

export default function Loading() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mt-12">
          <div className="h-11 w-11 rounded-full bg-muted animate-pulse" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="h-12 w-56 mt-6" />
        <Skeleton className="h-4 w-40 mt-4" />
        <div className="h-[320px] mt-8 rounded-[28px] bg-muted/50 animate-pulse" />
      </div>
    </div>
  );
}
