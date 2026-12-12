"use client";
import Link from "next/link";
import { onSearchLinkClick, warmSearch } from "@/app/components/search/open";
import { useRouter } from "next/navigation";
import { toast } from "@/app/components/ds/Toast";
import { ChevronLeft, Search, Share, Star } from "lucide-react";
import { haptic } from "@/app/lib/haptics";
import { cn } from "@/app/lib/utils";

const icon = "hit h-11 w-11 grid place-items-center rounded-full active:bg-muted";

/**
 * The phone stock and index pages' own top bar, in place of the site header: back on the
 * left, search, follow (stocks only) and share on the right, as in a broker's app. Hidden
 * from 768px up, where the site header and the star beside the name do these jobs.
 */
export function AppBar({
  shareTitle,
  following,
  onFollow,
}: {
  /** What a shared link is called, e.g. "Infosys (INFY) on Foursight". */
  shareTitle: string;
  /** Leave out for pages that can't go on the watchlist; the star is then hidden. */
  following?: boolean | null;
  onFollow?: () => void;
}) {
  const router = useRouter();

  const back = () => {
    haptic("select");
    // Opened from a link elsewhere: there's no page of ours to go back to.
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else router.push("/stocks");
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: shareTitle, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success({ title: "Link copied" });
      }
    } catch {
      // Closing the share sheet throws too; nothing to tell.
    }
  };

  return (
    <div className="app-bar md:hidden sticky top-0 z-40 -mx-4 sm:-mx-6 px-2 sm:px-4 h-14 flex items-center bg-background/90 backdrop-blur-xl">
      <button onClick={back} aria-label="Back" className={icon}>
        <ChevronLeft className="h-6 w-6" strokeWidth={2} />
      </button>
      <div className="ml-auto flex items-center">
        <Link href="/search" scroll={false} prefetch={false} onClick={onSearchLinkClick} onPointerDown={warmSearch} aria-label="Search stocks" className={icon}>
          <Search className="h-5 w-5" strokeWidth={1.75} />
        </Link>
        {onFollow && (
          <button
            onClick={onFollow}
            aria-label={following ? "Remove from watchlist" : "Add to watchlist"}
            aria-pressed={!!following}
            className={icon}
          >
            <Star className={cn("h-5 w-5 transition-colors", following && "fill-brand text-brand")} strokeWidth={1.75} />
          </button>
        )}
        <button onClick={share} aria-label="Share" className={icon}>
          <Share className="h-5 w-5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
