/* eslint-disable @next/next/no-img-element */
"use client";
import { useState } from "react";
import { cn } from "@/app/lib/utils";
import type { Profile } from "@/app/lib/api";
import { PatternAvatar } from "@/app/components/ds/PatternAvatar";

/**
 * The person's picture: their Google photo when they chose it, otherwise their pattern
 * (see PatternAvatar). Always exactly `size` pixels, so nothing moves when the photo loads
 * or fails.
 */
export function UserAvatar({ profile, size = 36, className }: { profile: Profile; size?: number; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const photo = profile.avatar === "photo" && profile.photoUrl && broken !== profile.photoUrl ? profile.photoUrl : null;
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block shrink-0 rounded-full overflow-hidden select-none",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <PatternAvatar seed={profile.handle} index={profile.pattern ?? undefined} size={size} className="absolute inset-0 h-full w-full" />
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
