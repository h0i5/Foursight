# Foursight product research: brokers, simulators and Indian market rules

Researched 11 December 2026. Every rate, date and timing below comes from the linked source. Anything I could not confirm is marked **[unverified]**.

---

## 1. What the leading brokers do well

### Stock page
- **Groww** stacks a lot of depth into a single scroll ([example page](https://groww.in/stocks/billionbrains-garage-ventures-ltd)):
  - a price header with the absolute and % change, plus "Add alert" and "Create Stock SIP"
  - range chips: 1D / 1W / 1M / 3M / 6M / 1Y / 3Y / 5Y / All
  - tabs: Overview / Technicals / News / Events
  - a **Performance** block: today's low/high bar, 52-week low/high bar, open, previous close, volume, and **lower and upper circuit limits**
  - Fundamentals (market cap, P/E, P/B, ROE, EPS, dividend yield, D/E), each with an **info tooltip that defines the term**
  - quarterly/yearly financials, shareholding pattern, similar stocks, news and an events calendar

  For a learner, the strongest patterns here are the inline definitions and showing the circuit limits.
- **Robinhood** keeps the page simple: price history, analyst ratings and earnings, then one persistent **Trade / Buy** button ([Robinhood](https://www.robinhood.com/us/en/support/articles/buying-a-stock/)).
- **Upstox** colours the last traded price against the previous close, marks holdings inside the watchlist, and shows **corporate-action alerts with an impact summary** ([Upstox updates](https://upstox.com/market-talk/january-updates-trade-from-charts-watchlist-tags-and-more/)).

### Order ticket
- **Robinhood** defaults to **buying in dollars**, with a toggle to shares. The flow is: order type → **Review** screen (with Edit) → **swipe up to submit**. Outside regular hours, buys are queued for the next open or converted to limit orders. It warns that "the last-traded price won't necessarily be the price that your buy order will be executed at" ([Robinhood](https://www.robinhood.com/us/en/support/articles/buying-a-stock/)).
- **Zerodha Kite** shows **available funds inside the order window**, with **charges displayed between required and available margin** ([Z-Connect](https://zerodha.com/z-connect/featured/order-placement-simplified)). It also offers:
  - 5-level market depth (expandable to 20), where clicking a bid or ask fills the price field
  - "market protection", which turns a market order into a limit order capped a set % from the last price
  - automatic order slicing above the freeze quantity, with a confirmation prompt
- **Coinbase (simple mode)** gives a **fixed quote that includes fees and spread** before you confirm. Limit, stop and bracket orders live only in Coinbase Advanced ([Coinbase help](https://help.coinbase.com/en/getting-started/other/coinbase-vs-coinbase-advanced)). That "simple by default, advanced on demand" split fits Foursight's direction.
- **Dhan** has:
  - **Forever orders**: target/stop-loss triggers that stay active for up to 365 days
  - baskets of up to 25 orders
  - a **24-hour kill switch** against impulsive trading ([Dhan blog](https://dhan.co/blog/trading-strategies/10-trading-features-on-dhan-that-other-brokers-dont-have.md))
- **Groww** offers stop-loss, bracket and trailing-SL orders for intraday, plus **1-click retry** for rejected orders ([Groww updates](https://groww.in/updates/updates-from-groww-group-more-watchlists-f-and-o-pause-sell-without-tpin-and-lots-more)).
- **Kite Nudges** warn before risky orders: penny stocks, surveillance (ASM/ESM) stocks, pledged promoter shares, sector concentration ([Zerodha support](https://support.zerodha.com/category/trading-and-markets/alerts-and-nudges)). This is ideal teaching material.

### Portfolio
- **Zerodha Console XIRR** covers every trade in a stock, adjusts for corporate actions, and for holdings under 365 days shows: *"XIRR is less suited for short-term investments. Consider absolute returns instead."* ([Zerodha support](https://support.zerodha.com/category/console/portfolio/holdings/articles/xirr-and-cagr-for-equity)).
- **INDmoney** analytics include total value over time, XIRR, absolute return, **comparison against the Nifty 50**, top contributors, dividend income, sector allocation and market-cap allocation ([INDmoney](https://www.indmoney.com/stocks/portfolio-analytics)). The page does not mention a realised vs unrealised split **[unverified]**.
- **Groww** shows the stocks P&L report in the app, with downloads ([Groww](https://groww.in/updates/updates-from-groww-group-more-watchlists-f-and-o-pause-sell-without-tpin-and-lots-more)).
- **Common pattern across brokers:** a header with current value, invested amount, **day's P&L** and **overall P&L**, with each holding expandable.

### Watchlists
- **Kite (May 2025)** ([Z-Connect](https://zerodha.com/z-connect/featured/introducing-new-marketwatch-on-kite)):
  - **25 lists × 250 instruments**, with 7 "favourite" tabs
  - named, coloured, collapsible **groups**, reorderable by drag
  - sort by % change, price or name
  - pre-built index lists (e.g. Nifty 50) that auto-update
  - a choice of whether change is measured from the previous close or today's open
- **Groww** raised its limit from 5 to 10 watchlists. **Upstox** added watchlist tags and **CSV export** ([Upstox](https://upstox.com/market-talk/january-updates-trade-from-charts-watchlist-tags-and-more/)).

### Alerts
- **Groww** offers price alerts with a validity of "Once" or "Every time". They expire after one month and only notify, never trade ([Groww](https://groww.in/blog/custom-alerts-feature-on-groww)).
- **Groww** also notifies on 5% moves, moving averages, circuit levels and corporate events, and has an events calendar filtered to holdings or watchlist ([Groww](https://groww.in/updates/updates-from-groww-group-more-watchlists-f-and-o-pause-sell-without-tpin-and-lots-more)).

### Market closed / AMO
- **Kite** takes equity AMOs from **4:00 PM to 8:58 AM**. Market and limit AMOs go to the exchange at 9:00 AM (the pre-open); SL orders go at 9:15 AM. Regular orders placed after hours **automatically become AMOs** ([Zerodha support](https://support.zerodha.com/category/trading-and-markets/charts-and-orders/order/articles/what-is-amo-and-when-can-we-place-it)).
- **Upstox** shows a **square-off timer** on open intraday positions after 3 PM ([Upstox](https://upstox.com/market-talk/january-updates-trade-from-charts-watchlist-tags-and-more/)).

### Education
- The best pattern is **contextual**: Groww's per-metric tooltips and Kite's Nudges teach at the moment a decision is made, not in a separate "learn" tab.

### Onboarding and empty states
- I found no authoritative public write-ups on these for the brokers above **[unverified]**.
- From general product knowledge: Robinhood and Coinbase use one-task-per-screen onboarding and empty states with a single call to action ("Buy your first stock"). Treat this as a design heuristic, not a cited fact.

---

## 2. What paper-trading and virtual-trading products do

| Product | Notable mechanics |
|---|---|
| **TradingView Paper Trading** | Market, limit and stop orders, with stop-loss/take-profit on the ticket. Trade from the chart or depth of market ([TV wiki](https://www.tradingview.com/wiki/Paper_Trading)). **Commissions are optional and off by default**, set as a % or a fixed amount, and shown in the Orders and History tabs ([TV blog](https://www.tradingview.com/blog/en/introducing-commissions-for-paper-trading-11222/)). Separate free competition, "The Leap". |
| **Webull Paper** | **Reset Account** on mobile and desktop. The legacy system let you set a new balance and auto-reset after 180 days of inactivity. Market, limit, stop, stop-limit, trailing and OCO/OTO orders. **Market orders fill only in regular hours, and nothing fills without real volume.** Export of order records ([Webull](https://www.webull.com/help/faq/11069-Paper-Trading)). |
| **thinkorswim paperMoney** | Reset to original settings at any time. P&L **includes paper commissions**. Shows each action's exact timestamp, P&L over several periods, and spreadsheet export ([Schwab](https://www.schwab.com/learn/story/practice-trading-risk-free-with-papermoney)). |
| **Investopedia Simulator** | Public or private **games with custom rules and starting cash**, with a leaderboard per game. Delayed quotes. Articles, quizzes and glossary alongside trading ([review, from a competitor](https://stockmarketgame.net/investopedia-simulator-the-ultimate-review)). |
| **StockGro (India)** | ₹10 lakh virtual cash. Daily "Arena" challenges during market hours, with rank-based rewards. Social following, tutorials, and partnerships with 100+ colleges ([YourStory](https://yourstory.com/2021/10/app-friday-fintech-stockgro-take-stock-of-share-market-)). |
| **Moneybhai (Moneycontrol)** | ₹1 crore cash plus ₹1 crore intraday limit, with **reset to ₹1 crore at any time**. Leagues with friends and a Leaders board. **Brokerage, splits and bonuses applied.** Intraday positions auto-squared off, and fills must match real volume ([Marketcalls](https://www.marketcalls.in/investment-game/moneybhai-investor-play-stock-markets-with-virtual-money.html)). That page notes the old address now redirects, so the game may be discontinued **[unverified]**. |
| **Groww / Upstox virtual trading** | I found no first-party virtual-trading feature from either; Upstox only publishes a [learning article](https://upstox.com/learning-center/share-market/what-is-paper-trading/article-1760/) **[unverified that none exists]**. |

**Common themes across these products:**
- reset, with a confirmation step
- private leagues or games with a leaderboard
- realistic costs (often optional)
- no fills when the market is closed or there is no volume
- corporate-action handling
- exportable history

The gaps where Foursight could stand out are **journals** and **achievements**, which none of these products feature prominently.

---

## 3. Indian market rules a realistic simulator should model

### Trading hours (NSE equity) ([Zerodha support](https://support.zerodha.com/category/trading-and-markets/trading-faqs/market-sessions/articles/what-are-pre-market-and-post-market-sessions-and-orders))

| Session | Time | Notes |
|---|---|---|
| Pre-open: order entry | 9:00–9:08 AM | Market and limit orders until 9:05; limit only from 9:05. Entry closes at a random moment between 9:08 and 9:10. |
| Pre-open: matching | 9:10–9:12 AM | Orders match at a single discovered opening price. |
| Pre-open: buffer | 9:12–9:15 AM | Transition to normal trading. |
| **Normal market** | **9:15 AM – 3:30 PM** | Continuous trading. |
| Closing price | — | Non-F&O stocks close at the VWAP of 3:00–3:30 PM. F&O stocks have a closing auction from 3:30 to 3:45 PM. |
| Post-close | 3:50–4:00 PM | Market orders only, at the closing price. |

**Simplest faithful model:** open 9:15–15:30 IST on trading days. Queue orders placed at any other time as AMOs and fill them at the next session's opening price.

### NSE trading holidays 2026 (equity segment)

Source: NSE circular "Trading holidays for the calendar year 2026", dated 12 Dec 2025 ([circular mirror](https://rhnvrm.github.io/stock-market-circulars/circulars/nse/2025/nse-2025-12-12-64f77fa4407e27e6-trading-holidays-for-the-calendar-year-2026)), plus a later special holiday.

| Date | Day | Holiday |
|---|---|---|
| 15 Jan 2026 | Thu | Maharashtra municipal elections (**declared later, special holiday**: [Business Standard](https://www.business-standard.com/markets/news/stock-market-holiday-january-15-maharashtra-elections-126011500103_1.html), [Angel One](https://www.angelone.in/announcements/market/trading-holiday-on-15-jan-2026-on-account-of-municipal-elections-in-maharashtra)) |
| 26 Jan 2026 | Mon | Republic Day |
| 3 Mar 2026 | Tue | Holi |
| 26 Mar 2026 | Thu | Shri Ram Navami |
| 31 Mar 2026 | Tue | Shri Mahavir Jayanti |
| 3 Apr 2026 | Fri | Good Friday |
| 14 Apr 2026 | Tue | Dr. Baba Saheb Ambedkar Jayanti |
| 1 May 2026 | Fri | Maharashtra Day |
| 28 May 2026 | Thu | Bakri Id |
| 26 Jun 2026 | Fri | Muharram |
| 14 Sep 2026 | Mon | Ganesh Chaturthi |
| 2 Oct 2026 | Fri | Mahatma Gandhi Jayanti |
| 20 Oct 2026 | Tue | Dussehra |
| 10 Nov 2026 | Tue | Diwali Balipratipada |
| 24 Nov 2026 | Tue | Prakash Gurpurb Sri Guru Nanak Dev |
| 25 Dec 2026 | Fri | Christmas |

**Holidays that fall on weekends:** 15 Feb (Mahashivratri), 21 Mar (Id-Ul-Fitr), 15 Aug (Independence Day) and 8 Nov (Diwali Laxmi Pujan).

**Muhurat trading:** Sunday 8 Nov 2026, reported as **2:20–3:30 PM** ([Choice](https://choiceindia.com/news/muhurat-trading-2026-date-timings-market-holidays)). This timing comes from news reports, not the NSE circular **[secondary source]**.

**Design implication:** keep the holiday list as data, not code, so it can be updated when NSE declares a special holiday like 15 January.

### Statutory charges (equity cash)

Rates from [Zerodha charges](https://www.zerodha.com/charges) unless noted.

| Charge | Delivery (CNC) | Intraday (MIS) |
|---|---|---|
| **STT** | 0.1% on buy **and** sell | 0.025% on sell only |
| **NSE transaction charge** | 0.00307% (₹307/crore each side, **effective 1 Mar 2026**, [NSE circular mirror](https://rhnvrm.github.io/stock-market-circulars/circulars/nse/2026/nse-2026-02-27-f0042baf6ef37ea8-revision-in-transaction-charges)) | same |
| **SEBI turnover fee** | ₹10/crore (0.0001%) | same |
| **Stamp duty** (buy side only) | 0.015% (₹1,500/crore) | 0.003% (₹300/crore) |
| **GST** | 18% on (brokerage + transaction charge + SEBI fee) | same |
| Brokerage *(broker-specific)* | ₹0 at Zerodha | lower of 0.03% or ₹20 per executed order |
| DP charge *(broker-specific)* | ₹15.34 per scrip per sell day at Zerodha | — |

- Budget 2026 raised STT **only on F&O**, from 1 April 2026. Equity delivery and intraday STT are unchanged ([Groww](https://groww.in/blog/what-is-stt), [Business Standard](https://www.business-standard.com/markets/news/markets-fm-hikes-stt-on-fo-trades-surprise-move-126020100888_1.html)).

**Worked example (₹1,00,000 trade):**
- **Delivery buy:** STT ₹100 + transaction ₹3.07 + SEBI ₹0.10 + GST ₹0.57 + stamp ₹15 ≈ **₹118.74**
- **Delivery sell:** ≈ ₹103.74, plus a DP charge if you model one
- **Intraday round trip** at a ₹20/₹20 brokerage model: ≈ **₹82.7**

Rounding rules (STT is rounded to the nearest rupee per contract note) are **[unverified]**. Show charges to the paisa and label them "approximate".

### Settlement, circuits and lot size
- **Settlement:** T+1 has applied to all equities since **27 Jan 2023** ([Business Standard](https://bsppd.business-standard.com/amp/article/markets/stock-markets-achieve-complete-transition-to-t-1-settlement-regime-123012700707_1.html)). An optional T+0 beta started in March 2024 ([Business Standard](https://www.business-standard.com/markets/capital-market-news/sebi-introduces-beta-version-of-t-0-rolling-settlement-cycle-on-optional-basis-124032100799_1.html)). For a simulator:
  - shares bought today appear in holdings as "T1" until the next trading day
  - sale proceeds are usable for new buys immediately, as brokers allow, but withdrawable only after T+1
- **Circuit limits:** stock price bands of **2%, 5%, 10% or 20%** around the previous close. Orders outside the band are rejected. Stocks with derivatives (or in indices with derivatives) have no fixed band; they use dynamic operating ranges instead.
- **Market-wide breakers:** at **10%, 15% and 20%** index moves, trading halts for a period that depends on the time of day ([Upstox help](https://upstox.com/help-center/what-are-price-bands-and-circuit-breakers-41535/), [SEBI](https://www.sebi.gov.in/legal/circulars/jun-2001/index-based-market-wide-circuit-breaker-in-compulsory-rolling-settlement_17986.html)).
- **Lot size:** does not apply in the equity cash segment, where the minimum is 1 share. Lot sizes are an F&O concept, so Foursight should never show them for equity.
- **Freeze quantity:** applies to F&O only; ignore it for cash equity.

---

## 4. Ranked feature ideas for Foursight

Effort: **S** < 1 day, **M** 1–3 days, **L** > 3 days.

| # | Feature | Why it matters for a learner | Effort | Risk notes |
|---|---|---|---|---|
| 1 | **Market-hours engine + holiday calendar** (IST, data-driven 2026 list, "Market open / closed, opens Mon 9:15" pill) | Real timing is the most basic realism; stops trades at 2 AM filling at stale prices | M | Time zones; special holidays need a manual data update |
| 2 | **AMO queue**: orders placed while closed are queued and fill at the next open price | Teaches that you can't trade after hours; mirrors Kite's auto-AMO | M | Needs a scheduled job or lazy fill on next read; idempotency |
| 3 | **Charges breakdown in the order ticket** (STT, exchange, SEBI, stamp, GST, optional brokerage) | Learners discover that costs eat returns | S–M | Keep the rate table in config with "as of" dates; label it "approx." |
| 4 | **Review step before submit** (est. price, qty, charges, total, cash after) | Matches Robinhood/Coinbase; prevents fat-finger orders | S | Don't add friction to sells beyond a single review |
| 5 | **Limit orders** (pending until price crosses; cancel/modify) | Core order type; teaches price vs certainty | M | Needs a price-check loop; partial fills out of scope |
| 6 | **Stop-loss (SL-M) orders** | Teaches risk management | M | Trigger logic on gaps; document the behaviour |
| 7 | **Buy by amount ↔ quantity toggle** (₹ amount → whole shares, leftover shown) | Beginners think in rupees, not shares | S | No fractional shares in India; floor the quantity and explain why |
| 8 | **Circuit-limit validation and display** (upper/lower band on stock page; reject outside band) | Realism plus education | S–M | Band data may not be in the feed; compute from previous close only if the band is known |
| 9 | **Day P&L vs overall P&L in portfolio header** | Standard broker pattern; often confused | S | Day P&L needs the previous close |
| 10 | **Realised vs unrealised P&L** (FIFO lots) | Teaches booked vs paper gains; needed for tax lessons | M | Data migration for existing orders |
| 11 | **Reset portfolio** (with typed confirmation; archive old run) | Universal in simulators; encourages experimentation | S | Destructive; keep history in an archived "season" |
| 12 | **Onboarding: 3 screens + "first trade" guided flow** | Gets users to an "aha" moment fast | M | Keep it skippable |
| 13 | **Empty states with one CTA** (no holdings, no orders, empty watchlist) | "Less is more"; guides next action | S | — |
| 14 | **Inline glossary tooltips** (P/E, circuit, LTP, STT, AMO, T+1) | Contextual teaching (Groww pattern) | S | Write copy carefully and keep it factual |
| 15 | **Nudges** (concentration > 25% of portfolio, trading a penny or high-volatility stock, many trades in a day) | Teaches risk habits (Kite pattern) | M | Must not feel naggy; allow dismiss |
| 16 | **Multiple watchlists + drag reorder** | Organisation; matches Kite/Groww | M | Mobile drag UX; cap the number of lists |
| 17 | **Pre-built index watchlists** (Nifty 50, Bank Nifty) | Instant starting point for new users | S | Constituents change; need a data source |
| 18 | **Search improvements** (recent searches, trending, symbol + name fuzzy match, keyboard nav) | Search is the main entry point | S–M | — |
| 19 | **Price alerts** (once / every time; in-app bell) | Teaches watching without acting | M | No push channel yet; in-app only at first |
| 20 | **Trade journal** (note on each order: why I bought, target, exit plan; review later) | The best learning tool; rare in competitors | M | Private by default |
| 21 | **Portfolio vs Nifty 50 benchmark chart** | "Did I beat the index?" is the key lesson | M | Needs historical index data |
| 22 | **XIRR with short-period warning** | Teaches annualised returns properly | M | Follow Zerodha: warn below 365 days |
| 23 | **Sector / market-cap allocation donut** | Teaches diversification | M | Needs sector metadata |
| 24 | **T+1 settlement display** ("T1" badge on today's buys) | Indian-specific realism | S | Don't block selling T1 shares (BTST is allowed), just label them |
| 25 | **Achievements** (first trade, first limit order, held 30 days, beat Nifty for a month, used a stop-loss) | Motivation; reinforces good habits, not churn | M | Avoid rewarding trade volume |
| 26 | **Leaderboard / private leagues** (friends, by % return over a season) | Social motivation (StockGro, Investopedia) | L | Gaming via all-in bets; rank by risk-adjusted return or cap position size; moderate usernames |
| 27 | **Order history filters + CSV export** | Review and accountability (Upstox, thinkorswim) | S | — |
| 28 | **Stock page enrichment** (day range bar, 52-week bar, prev close/open, volume, range chips) | Better context per decision | S–M | Depends on the quote feed |
| 29 | **Learn hub: 8–10 micro-lessons tied to actions** (e.g. "place your first limit order") | Structured learning (Investopedia, StockGro) | M–L | Content upkeep; keep it short |
| 30 | **Slippage model** (fill market orders at best ask/bid from the order book, not LTP) | Teaches that market orders aren't free | M | Book may be synthetic; disclose the method |
| 31 | **Corporate actions** (splits/bonuses adjust qty and avg price; dividends credited) | Avoids fake P&L jumps on splits | L | Data source is hard; start with a manual list |
| 32 | **Intraday (MIS) product with 3:20 PM auto square-off + timer** | Indian trader realism (Upstox timer, Moneybhai) | L | Adds complexity; might confuse beginners; keep it behind an "advanced" toggle |
| 33 | **Kill switch / cool-off** ("pause trading for 24h") | Healthy habits (Dhan) | S | — |
| 34 | **Dark mode + reduced-motion + accessible colour pairs** (not red/green alone) | Accessibility; Coinbase-clean | S–M | — |
| 35 | **PWA install + offline shell** | Mobile-first users can "install" the app | S–M | Cache invalidation |
| 36 | **Optional "realism level" setting** (Beginner: no charges; Realistic: charges + slippage + hours) | TradingView makes commissions optional; lets beginners start simple | S once #3/#30 exist | Leaderboards must compare same-mode portfolios |
| 37 | **Shareable P&L card / season summary** | Organic growth | S–M | Privacy; opt-in only |
| 38 | **Events calendar** (results dates for holdings/watchlist) | Teaches that earnings move prices | M | Data source |

**Suggested order:**
- **Phase 1** (realism core): #1–4, 7, 9, 11, 13, 14, 24
- **Phase 2** (orders and insight): #5, 6, 8, 10, 16, 18, 20, 27, 28
- **Phase 3** (motivation and learning): #12, 15, 19, 21–23, 25, 29, 36
- **Later:** #26, 30–32, 37, 38

---

### Caveats
- Broker-specific fees (brokerage, DP charges) vary by broker. Model them as a configurable "broker profile", with Zerodha-like defaults.
- The Muhurat timing comes from secondary news sources.
- Pre-open timings come from Zerodha's support page. The NSE page redirected to a different domain, which I did not follow.

