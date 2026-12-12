"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { onOpenSearch } from "./open";

// The overlay carries the list of every listed stock, so it loads on its own, in the
// background once the page is idle, rather than with every page.
const SearchOverlay = dynamic(() => import("./Search").then((m) => m.SearchOverlay), { ssr: false });

/**
 * Shows search over the current page the moment it's asked for. It used to open by going
 * to /search, which waited on a server round trip before anything showed. Now it opens in
 * the browser and adds one history entry with the same address, so Back (or the phone's
 * back gesture) closes it. Opening a stock from it replaces that entry, so Back from the
 * stock goes to where search was opened.
 */
export function SearchHost() {
  const [state, setState] = useState<{ shut: boolean } | null>(null);
  const open = useRef(false);
  const popped = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    const load = () => {
      import("./Search").catch(() => {});
    };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(load, { timeout: 3000 });
    else globalThis.setTimeout(load, 1500);
  }, []);

  useEffect(
    () =>
      onOpenSearch(() => {
        if (open.current) return;
        open.current = true;
        popped.current = false;
        window.history.pushState({ fsSearch: true }, "");
        setState({ shut: false });
      }),
    []
  );

  // Back closes it.
  useEffect(() => {
    const onPop = () => {
      if (!open.current || popped.current) return;
      popped.current = true;
      setState((s) => (s ? { shut: true } : s));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // A stock opened from search replaces the entry; just go away.
  const first = useRef(pathname);
  useEffect(() => {
    if (pathname === first.current) return;
    first.current = pathname;
    if (open.current) {
      popped.current = true;
      open.current = false;
      setState(null);
    }
  }, [pathname]);

  if (!state) return null;
  return (
    <SearchOverlay
      shut={state.shut}
      onHidden={() => {
        open.current = false;
        setState(null);
        if (!popped.current && window.history.state?.fsSearch) window.history.back();
      }}
    />
  );
}
