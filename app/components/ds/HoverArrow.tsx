import { cn } from "@/app/lib/utils";

/**
 * The arrow at the end of a link or button: a chevron at rest that grows a stem when the
 * link is hovered or focused, Stripe style. It reacts to the nearest link or button around
 * it (see .hover-arrow in globals.css), so the parent needs no extra class. The box keeps its
 * size, so nothing around it moves. Drawn on the same 24 grid and stroke as Lucide icons.
 */
export function HoverArrow({ className, strokeWidth = 2 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn("hover-arrow size-4 shrink-0", className)}
    >
      <path className="hover-arrow-stem" d="M5 12h14" />
      <path className="hover-arrow-tip" d="m12 5 7 7-7 7" />
    </svg>
  );
}
