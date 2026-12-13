# Foursight improvement plan

Written overnight, 11–12 December 2026, from a read of both repos (h0i5/Foursight at 706fa1e, h0i5/Foursight-Server at ca81289), the live behaviour other threads recorded, and a study of Indian brokers and paper-trading apps (`research.md` beside this file has the sources, the 2026 NSE holiday list and the charge rates).

Scoring: **Impact** (how much a learner notices or benefits), **Effort** (S < 1 day, M 1–3 days, L > 3 days), **Risk** (L/M/H: chance of breaking money, auth or data). Items are ranked by impact ÷ (effort × risk) inside each group.

Ground rules kept throughout: Coinbase-clean, less is more, sentence case, say only what's needed, no glow, flat charts. D1 free tier (5M reads/day): every new query must be an index lookup and go in `test/reads.test.ts`.

---

## What Foursight is missing most, in one paragraph

Foursight already looks like a real broker. What it doesn't yet do is **teach like one**. A learner can buy at 2 AM and fill at yesterday's close, never sees what a real trade would cost in taxes and fees, can't tell today's move from the all-time result, can't undo a bad run, and has no record of *why* they traded. The highest-value work is realism (market hours, charges, order types) and reflection (day vs total P&L, realised P&L, a journal, a benchmark against the Nifty 50). Social features (leagues, leaderboards) come after that, because they reward gambling unless the realism is in place first.

---

## Audit findings

### Trading logic (server)
1. **Orders fill at any hour.** `POST /me/orders` and `/transaction/buyScrip` fill at the last traded price even when NSE is closed (nights, weekends, holidays). `sessionOpen()` ignores holidays and is only used for cache TTLs. Realism gap #1; also lets anyone "trade" on news after the close at the stale price.
2. **No charges.** Real delivery trades pay STT (0.1% each side), exchange fee, SEBI fee, stamp duty (buy) and GST. A ₹1 lakh delivery buy costs about ₹118.74. Learners never see this.
3. **Market orders only.** No limit, stop-loss or after-market orders.
4. **Realised profit is stored but never shown.** `trades.realized_pnl_paise` is written on every sell, but no endpoint sums it and the site doesn't read it. Summing it per request would read every trade row, so it needs a running total on `accounts`.
5. **Fills ignore the order book.** A market buy fills at LTP, not the best ask. Fine for now; a slippage option is a later realism setting.
6. **Average-cost method is correct** (cost removed pro rata, realised = proceeds − cost removed, all in integer paise, one D1 batch per trade with optimistic guards). No change needed.
7. **Order validation is sound** (whole shares 1–100,000, symbol regex, cash and holding checks inside the batch). Circuit limits aren't enforced; at a market price that is fine.
8. **17 of 2,167 wallets hold unexplained extra cash** (up to about ₹12 lakh, from legacy bugs). Your call; options in the decisions list.

### Account and auth
9. **The session token travels in the URL** after Google sign-in (`/auth/callback?token=…`), lands in browser history (the callback uses `router.push`, not `replace`) and could reach logs. The cookie is set from JavaScript without `Secure`/`SameSite`. Fix: send it in the URL fragment, read it with `replace`, set `Secure; SameSite=Lax`. Longer term: an httpOnly cookie set by the API.
10. **Passwords are SHA-256'd in the browser before sending.** Harmless (the server PBKDF2s it again) but it makes the SHA the real password. Leave as is; changing it breaks every existing login.
11. **Tokens last 7 days with no revocation.** Acceptable for a paper app. A "sign out everywhere" would need a token version column.

### Frontend: correctness and honesty
12. **"All time" on the portfolio and home header is wrong.** It shows unrealised P&L on current holdings only, so selling a winner makes "all time" go *down*. Fixed tonight: today's change and the return on holdings are labelled for what they are.
13. **Day change per holding is sent by the server but never shown.** Fixed tonight.
14. **The watchlist star never shows whether a stock is already followed**, and you can't unfollow from the stock page. Fixed tonight.
15. **The order ticket doesn't say the market is closed.** After hours it fills at the last price without telling you. Fixed tonight (honest note + market status), and properly fixed by the after-market queue on the server branch.
16. **A network error on a stock page says "We couldn't find RELIANCE".** Should offer a retry instead.

### Performance
17. **The landing page refetches every minute, forever,** including 7–8 candle series (hero, hills, five sparklines), even with the tab hidden or the market closed. Fixed tonight: pauses while hidden, and refreshes candles only while the market is open.
18. **The full NSE symbol list (261 KB source) is bundled into the stock, home, watchlist and search pages** through `lib/names.ts`. A compact `{symbol: name}` map, loaded once and cached, would cut it by about 60%. Left for the cleanup thread to avoid colliding with it.
19. **`lib/logo-map.json` is 98 KB.** Check whether it ships to the client; if so, move to the `/logo/[symbol]` route only. Done: the map is gone from the site; Foursight-Server builds it and logos load from the assets bucket.

### Copy, design, accessibility
20. Copy is in good shape after tonight's landing rewrite. Remaining: error and empty states for portfolio/orders use the same generic line; tooltips for terms learners won't know (circuit, buyers to sellers, average price, LTP).
21. Colour is the only signal for gain/loss in a few places (order rows use arrows, good; holdings return uses colour + sign, good). Keep the sign on every number.
22. Reduced motion is respected by the new components; keep it for new work.

### SEO
23. Done by the SEO task (sitemap, metadata, OG images). Next: a `/learn` section of short guides (what is a circuit limit, STT, T+1) would rank for beginner searches and feed the tooltips.

---

## The plan

### A. Ship tonight (safe, frontend only, each merged with a rollback point)

| # | Item | Impact | Effort | Risk |
|---|---|---|---|---|
| A1 | **Honest portfolio header**: today's change (from the day change the server already sends) and the return on holdings, labelled correctly, on Portfolio and Home (per-holding day change left for later) | High | S | L |
| A2 | **Market status everywhere it matters**: one `market.ts` with NSE hours and the 2026 holiday list as data; a quiet "Market closed · opens Mon 9:15 AM" line on the stock page, and an honest note in the order ticket that after-hours orders fill at the last price | High | S | L |
| A3 | **Order ticket upgrades**: a Max button (all your cash or all your shares), and an "If this were a real trade" charges estimate (STT, exchange, SEBI, stamp, GST) with a one-line explanation. Display only; no ledger change. Buy by amount moved to later (C14) | High | S–M | L |
| A4 | **Watchlist star that knows**: filled when followed, tap again to unfollow | Med | S | L |
| A5 | **Landing page polling**: pause when hidden, no candle refetch while the market is closed | Med | S | L |
| A6 | **Order history export**: download the whole history (up to 2,000 orders, 50 per request) as CSV | Low–Med | S | L |
| A7 | **Stock page retry** instead of "couldn't find" on a network error | Low | S | L |
| A8 | **Glossary hints** (held back: it adds text to a page you want clean; revisit with C5) on the stock page stats (circuit limits, buyers to sellers, volume, previous close) as small tap-to-open notes | Med | S | L |

### B. On branches for your review (risky or radical)

Each has a PR and, for the frontend, a Vercel preview. None is merged.

| # | Item | Why it needs you | Impact | Effort | Risk |
|---|---|---|---|---|---|
| B1 | **Market hours on the server + after-market orders**: orders placed while NSE is closed (including 2026 holidays) are queued and fill at the next session's opening price; the user can cancel a queued order | Money logic + new table (`pending_orders`) + a cron trigger | Very high | M | M |
| B2 | **Realised profit**: a running `realized_paise` on `accounts`, backfilled once from `trades` (one-off read of ~all trade rows, run after the 05:30 reset), shown as "Booked profit" on the portfolio | Schema change + backfill | High | S–M | M |
| B3 | **Sign-in token out of the URL**: fragment instead of query string, `router.replace`, `Secure; SameSite=Lax` cookies (both repos, must deploy together) | Auth | Med | S | M |
| B4 | **Reset my portfolio**: typed confirmation, back to ₹2.5 lakh, old trades kept and marked as a previous run | Deletes holdings | High | M | M–H |
| B5 | **Realistic mode (optional charges)**: per-account setting that deducts the statutory charges on every fill and records them on the trade | Money logic + schema | High | M | M |
| B6 | **Limit and stop-loss orders**: pending orders checked by the same cron as B1 against live quotes, with cancel | Money logic, provider load | Very high | L | M–H |
| B7 | **Trade journal**: an optional "why" note on each order, a reflection prompt a week later | New table | High | M | L–M |
| B8 | **Benchmark against the Nifty 50**: daily net-worth snapshots (cron, one row per active account per day) and a chart vs the index | New table, write volume | High | M | M |

### P. An app-like phone view (from the Paasa screenshot, Dec 11)

What makes Paasa's stock screen feel like an app, and what Foursight takes from it, in Foursight's own look:

| Paasa pattern | Foursight version | Status |
|---|---|---|
| Stock page is a pushed screen: no site header, no tab bar, a back arrow | On phones the stock page hides the site header and tab bar and shows its own bar: back, search, follow (star), share. Back goes to the previous page, or to Stocks when opened from a link | Branch `improve/app-stock-page` |
| Ticker, exchange pill, green "Market open" pill | `RELIANCE` · `NSE` pill · "Market open" (green tint) or "Market closed" (grey) | Branch |
| Name, then a very large price | Name under the pills, the big rolling price under it | Branch |
| "Last updated 12:16 AM" with a refresh icon | "Updated 12:16 am" with a refresh icon that fetches the price again | Branch (all sizes) |
| Edge-to-edge chart, dashed previous-close line | Chart runs to the screen edges on phones; the dashed previous-close line was already there | Branch |
| Range pills, selected one filled | Already the sliding Segmented control | Done |
| Sticky full-width Buy at the bottom | Buy and Sell pinned to the very bottom (no tab bar under them now) | Branch |
| Pure black dark mode | Check that dark mode's background is true black on OLED phones | Later (P1) |
| About with "Read more" | Needs a company-description source; none today | Later (P2) |
| Share | Native share sheet, or copy link where there is none | Branch |

More app-like touches for later, in order of value:
- **P3 Pull to refresh** on Home, Portfolio and Watchlist.
- **P4 Swipe back** gesture feel: the pushed-screen transition (slide in from the right) on stock pages.
- **P5 Tab bar memory**: each tab keeps its scroll position when you come back to it.
- **P6 Install as an app (PWA)** with a proper icon and splash (C12).
- **P7 Bottom-sheet search** that opens from the app bar's search icon in place of a new page.
- **P8 Sell button only when you hold the stock**, single full-width Buy otherwise, like Paasa.

### C. Later (worth doing, not tonight)

| # | Item | Notes |
|---|---|---|
| C1 | Leagues with friends (private, % return over a season) | Only after B1/B5 so all-in bets at stale prices can't win |
| C2 | Multiple watchlists, drag to reorder, pre-built Nifty 50 list | Schema already has `position` |
| C3 | Price alerts (in-app; email later) | Needs the B1 cron and a notification surface |
| C4 | First-trade onboarding (three steps, skippable) | After A3 lands |
| C5 | `/learn`: eight one-minute guides tied to actions | SEO + tooltips source |
| C6 | Nudges: concentration > 25%, penny stocks, many trades in a day | Teaching moments, dismissible |
| C7 | XIRR with Zerodha's under-365-days caveat; sector allocation | Needs sector data |
| C8 | T+1 label on today's buys | Display only |
| C9 | Slippage option (fill at best bid/ask from the book) | Part of realistic mode |
| C10 | Corporate actions (splits, bonuses) | Data source is the hard part |
| C11 | Move the site from the v1 shims to `/api/v2/me/*` (paise, one portfolio call) | Coordinate with the cleanup thread |
| C12 | PWA install | Small, after the design settles |
| C13 | Shareable season card | Opt-in only |
| C14 | Buy by amount (₹) as well as shares in the order ticket | Small, after A3 is seen |

---

## Decisions only you can make

1. **The 17 wallets with unexplained extra cash** (up to ~₹12 lakh): leave, cap at ₹2.5 lakh plus realised gains, or reset them. I suggest leaving them until B2 lands, then capping only cash that no trade explains.
2. **After-hours orders (B1)**: queue them (Kite/Robinhood style, my pick) or reject them with "The market's closed".
3. **Charges (B5)**: off by default with a "Realistic" switch (TradingView style, my pick), or on for everyone.
4. **Reset (B4)**: unlimited, or once a month so leaderboards later can't be gamed.
