import { cn } from "@/app/lib/utils";

/** A phone outline to show app screens in. */
export function Phone({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative w-full max-w-[300px] h-[540px] rounded-[48px] p-2.5 bg-foreground/90 dark:bg-[#23252b] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.45)]", className)}>
      <div className="relative h-full w-full rounded-[40px] overflow-hidden bg-background">
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 h-6 w-24 rounded-full bg-foreground/90 dark:bg-black z-10" />
        <div className="h-full pt-12 px-5 pb-5 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
