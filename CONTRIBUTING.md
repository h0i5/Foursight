# Contributing to Foursight

## Green

Two greens, two jobs. `brand` (Foursight teal) is ours: ticks, receipts, "Filled", "Live" and
other status dots, Buy and anything else that means done, on or yours. `positive` (and
`negative`) only say which way a price or a profit moved: day change, P&L, gainers, bids,
chart lines. If a green isn't a number going up, it's `brand`.

## Opening and closing

Anything that opens over the page animates in and out; nothing appears or vanishes in one frame.

- Sheets, dialogs and full-screen viewers use `useSheetMotion` (`app/components/ds/sheet-motion.ts`), usually through `Sheet`: up from the bottom on phones, a short fade and scale on larger screens, on one curve and speed. Keep them mounted until `onHidden` runs, so the close plays out.
- Menus use the `.menu-pop` class with `data-closed`, and stay in the page while closed.
- Both turn to a plain fade or nothing under reduced motion. No bounce, and no movement on hover.
- Hover hints use `Tooltip` (`app/components/ds/Tooltip.tsx`), never a `title` attribute (lint fails on one).

## Loading without layout shift

Nothing on a page may move while it loads, and a signed-in visitor must never see the
signed-out page, even for one frame. The **Load check** workflow
(`scripts/load-check.mjs`) loads every page signed out and signed in, on a phone, a laptop and
a big screen, in light and dark, with slow prices, fonts and logos. It fails a pull request on
any layout shift or wrong sign-in state. Keep it green when you add, change or remove things.

On a pull request it loads only the pages your change can reach (`scripts/load-check-pages.mjs`
follows imports from each page). A change to anything every page loads, such as the root
layout, navbar, tab bar, shared code, styles, `public/` or config, loads every page, and so
does every push to main. A change no page loads (docs, other workflows and scripts) skips it.
Every page runs as six jobs side by side, one per screen size and theme. A new page must be added to `scripts/load-check.mjs`; until it is, a
change to it loads every page.

### Sign-in state

- An inline script in `<head>` (`app/lib/auth-script.ts`) sets `<html data-auth="in|out">`
  from the sign-in cookie before the first paint. Pages are static HTML, so React can't know
  until it starts.
- Anything that differs by sign-in state goes through `AuthSwitch`, `SignedIn` or `SignedOut`
  (`app/components/auth/AuthState.tsx`). Never `loggedIn && …` or `loggedIn ? a : b` in what's
  drawn: that renders the signed-out version first. `useLoggedIn()` is fine for effects and
  handlers.
- The wrappers use `display: contents`, which takes no margin. Space their parent with
  `flex flex-col gap-*`, not `space-y-*`.
- Values a server component needs (like that script) live in plain modules, not in a
  `"use client"` file, or they arrive as client references instead of their value.

### Skeletons

- A skeleton is the real component's loading state: the same boxes, padding and line heights,
  so it is exactly as tall as what replaces it.
- Text: `<SkeletonText className="…the real text's classes…" bar="w-24" />`. The bar sits in a
  line box of that font size and line height.
- Stock lists: `<RowSkeleton rows={n} />` with the exact number of rows the list shows. Keep
  that number in one constant used by both the fetch or `slice` and the skeleton.
- Something that only appears after data arrives (a section, a range bar, a note) gets a
  placeholder of its own size while loading. Don't render nothing and then pop in.
- A block whose height depends on the account (holdings, orders, watchlist, your position):
  wrap it in `<Hold id="…">` (`app/components/ds/Hold.tsx`). It saves the loaded height in
  the browser, and a script in `<head>` gives the loading block that height on the next visit.
  Inside a `Hold`, use `<RowSkeleton hold="…same id…" />` so the rows fill it.
- Fonts use `display: "optional"`, so text never re-wraps when a font arrives late.
- Logos and pictures always have a fixed size (see `Avatar`).

### Adding a page

Add it to `PUBLIC` and/or `PRIVATE` in `scripts/load-check.mjs`, with fake data for any new
API call in its `API` table, so the check covers it.
