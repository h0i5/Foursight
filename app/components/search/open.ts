/**
 * Opens search over the current page without a trip to the server. The search button,
 * the ⌘K / Ctrl K shortcut and anything else call openSearch(); SearchHost, mounted once
 * in the layout, listens and shows the overlay.
 */
type Listener = () => void;
const listeners = new Set<Listener>();

export function openSearch() {
  for (const l of listeners) l();
}

export function onOpenSearch(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Loads the search code and today's movers ahead of time, so the overlay opens with them ready. */
export function warmSearch() {
  import("./Search").then((m) => m.warmSearch()).catch(() => {});
}

/** For a link to /search: a plain click opens the overlay here instead of loading the page. */
export function onSearchLinkClick(e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; preventDefault: () => void }) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  openSearch();
}
