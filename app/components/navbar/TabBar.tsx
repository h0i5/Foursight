"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, isActive } from "./Navbar";
import { TAB_ICONS } from "./TabIcons";
import { RuneIcon } from "@/app/components/ds/icons";
import { SignedIn } from "@/app/components/auth/AuthState";
import { haptic } from "@/app/lib/haptics";

const HIDE_ON = ["/", "/login", "/signup", "/logout"];
/** Below this scroll position the bar is always full size. */
const TOP = 48;
/** How far you scroll one way before the bar shrinks or grows back. */
const TRAVEL = 24;

/** Whether this page shows the phone tab bar when signed in: not on the landing or sign-in pages. */
export function useTabBar() {
  return !HIDE_ON.includes(usePathname());
}

/**
 * Shrinks the bar while you scroll down and brings it back when you scroll up, the way
 * iOS's floating tab bar does. Reads the scroll position once per frame.
 */
function useMinimized(active: boolean, pathname: string) {
  const [min, setMin] = useState(false);
  // A new page starts with the bar full size.
  useEffect(() => setMin(false), [pathname]);
  useEffect(() => {
    if (!active) return;
    let last = window.scrollY;
    let travel = 0;
    let frame = 0;
    const read = () => {
      frame = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      // The bounce past either end on iPhone isn't a change of direction.
      if (y < 0 || y > max) return;
      const d = y - last;
      last = y;
      if (y < TOP) {
        travel = 0;
        setMin(false);
        return;
      }
      if (d === 0) return;
      travel = Math.sign(d) === Math.sign(travel) ? travel + d : d;
      if (travel > TRAVEL) setMin(true);
      else if (travel < -TRAVEL) setMin(false);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [active]);
  return [min, setMin] as const;
}

/**
 * Phone navigation: a glass capsule floating above the bottom of the screen, with a pill that
 * slides to the tab you're on. Everything that moves is a transform or an opacity, so the
 * browser animates it without laying the page out again (styles in globals.css, .tab-bar).
 */
export default function TabBar() {
  const pathname = usePathname();
  const show = useTabBar();
  const [min, setMin] = useMinimized(show, pathname);
  // The pill appears in place on first paint, then slides when the page changes.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!show) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [show]);
  if (!show) return null;
  const index = NAV.findIndex((n) => isActive(pathname, n.href));

  // In the HTML from the start for signed-in visitors (see AuthState), so it never pops in.
  return (
    <SignedIn>
      {/* Holds space at the end of the page so the bar never covers the footer. Its size
          never changes, so the page doesn't move when the bar shrinks. */}
      <div aria-hidden className="tab-bar-space md:hidden" />
      <nav
        aria-label="Main"
        className="tab-bar md:hidden"
        data-min={min ? "" : undefined}
        data-ready={ready ? "" : undefined}
        // Touching the small bar grows it back first, as on iPhone.
        onPointerDown={() => min && setMin(false)}
      >
        <ul>
          {index >= 0 && (
            <li aria-hidden className="tab-bar-pill" style={{ transform: `translate3d(${index * 100}%,0,0)` }}>
              <span />
            </li>
          )}
          {NAV.map((n) => {
            const icon = TAB_ICONS[n.href];
            const on = isActive(pathname, n.href);
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  aria-current={on ? "page" : undefined}
                  data-on={on ? "" : undefined}
                  onClick={() => {
                    if (!on) haptic("select");
                  }}
                >
                  <span className="tab-bar-icon" aria-hidden>
                    <RuneIcon name={icon} />
                    <RuneIcon name={icon} variant="fill" />
                  </span>
                  <span className="tab-bar-label">{n.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </SignedIn>
  );
}
