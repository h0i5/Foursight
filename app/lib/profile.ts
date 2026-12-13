"use client";
import { getCookie } from "cookies-next";
import { useEffect, useSyncExternalStore } from "react";
import { getProfile, type Profile } from "./api";
import { sessionClientId } from "./session";

/**
 * The signed-in person's profile, kept in localStorage so the menu and greeting show the
 * right name and picture on the first paint after load, then refreshed from the server
 * once per page load.
 */
const KEY = "fs-profile";
const EVENT = "fs-profile";

type Saved = { clientID: string; profile: Profile };

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

let lastKey: string | undefined;
let lastParsed: Profile | null = null;

/** The saved profile for the account that is signed in now, or null. */
export function cachedProfile(): Profile | null {
  const raw = read();
  const clientID = sessionClientId();
  // Same snapshot for the same inputs, as useSyncExternalStore needs.
  const key = `${clientID}\n${raw ?? ""}`;
  if (key !== lastKey) {
    lastKey = key;
    lastParsed = null;
    try {
      const saved = raw ? (JSON.parse(raw) as Saved) : null;
      // Saved for another account that signed in on this browser: not this person's.
      if (saved && clientID && saved.clientID === clientID) lastParsed = saved.profile;
    } catch {
      /* a damaged entry counts as none */
    }
  }
  return lastParsed;
}

export function saveProfile(profile: Profile) {
  const clientID = sessionClientId();
  if (!clientID) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ clientID, profile } satisfies Saved));
  } catch {
    /* private mode: the menu falls back to the plain icon */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function forgetProfile() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing saved */
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

let refreshing: Promise<boolean> | null = null;

/**
 * Fetches the profile once per page load and saves it. Resolves to false when the request
 * failed; errors leave the saved one in place.
 */
export function refreshProfile(force = false): Promise<boolean> {
  if (!getCookie("token")) return Promise.resolve(false);
  if (!refreshing || force) {
    refreshing = getProfile()
      .then((p) => {
        if (p) saveProfile(p);
        return true;
      })
      .catch(() => {
        // The next call asks again instead of reusing this failure.
        refreshing = null;
        return false;
      });
  }
  return refreshing;
}

/**
 * "pending" on the server and during hydration, so server and first client render match;
 * then the saved profile (or null when there's none yet).
 */
export function useProfile(): Profile | null | "pending" {
  const p = useSyncExternalStore<Profile | null | "pending">(subscribe, cachedProfile, () => "pending");
  useEffect(() => {
    refreshProfile();
  }, []);
  return p;
}

/** The first word of the display name, for "Good morning, Asha". */
export function firstName(p: Profile | null | "pending"): string {
  if (!p || p === "pending") return "";
  return p.displayName.split(/\s+/)[0] ?? "";
}

/** Up to two letters for an initials avatar. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : [words[0] ?? ""];
  return letters.map((w) => [...w][0] ?? "").join("").toUpperCase() || "?";
}
