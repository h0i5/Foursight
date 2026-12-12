/* eslint-disable @next/next/no-img-element */
"use client";
import { useState } from "react";
import { cn } from "@/app/lib/utils";
import type { Profile } from "@/app/lib/api";
import { initials } from "@/app/lib/profile";

/**
 * The person's picture: their Google photo when they chose it, otherwise their initials
 * on a brand-tinted circle. Always exactly `size` pixels, so nothing moves when the photo
 * loads or fails.
 */
export function UserAvatar({ profile, size = 36, className }: { profile: Profile; size?: number; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const photo = profile.avatar === "photo" && profile.photoUrl && broken !== profile.photoUrl ? profile.photoUrl : null;
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-grid place-items-center shrink-0 rounded-full overflow-hidden font-display font-semibold select-none",
        "bg-brand/15 text-brand",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {initials(profile.displayName)}
      {photo && (
        <img
          src={photo}
          alt=""
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setBroken(photo)}
        />
      )}
    </span>
  );
}
