# Analytics

Foursight uses [Umami Cloud](https://umami.is) (free Hobby plan: 100k events a month, 6 months
of data). Set up in `app/lib/analytics.ts` and `app/components/analytics/Umami.tsx`.

## What is and isn't collected

- No cookies. Umami counts visits from a daily-rotating hash, not an ID stored on the device.
- Nothing is sent when the browser has Do Not Track or Global Privacy Control on.
- Only the live site counts (`foursight.harshiyer.in`); previews, localhost and CI send nothing.
- Each page view sends the path only (no query string or `#` part) and the referring site's
  origin only. The one exception is a campaign link's `?r=` code (below). `/auth`, `/connect` and `/logout` send no page views, since their addresses can
  carry sign-in tokens or app approval requests.
- Event data never holds emails, usernames, handles, display names, stock symbols, amounts,
  quantities, tokens or IDs. It holds only the small fixed values listed below.
- Orders placed by apps and agents (MCP, API keys) never touch the site, so they're not in
  Umami; the server's own order log (source column) covers them.

Vercel Web Analytics also runs (`<Analytics />` in the root layout), for page views only.

## Events

Add new events to `EventName` in `app/lib/analytics.ts` and to this list. Track things people
do, not things they look at (no hover, scroll or keystroke events), and never personal data.

### Getting people in

| Event | Data | When |
| --- | --- | --- |
| `cta-click` | `place`: hero, try-it, market, search, closing, navbar, menu, footer, dashboard-card, stock, connect; `target`: signup, login, agents, dashboard, stock, explore | A sign-up, sign-in, agents, dashboard or Explore link is pressed |
| `faq-open` | `question`: 1–n | A landing-page question is opened |
| `sign-in-prompt` | `for`: trade, watchlist | A signed-out visitor tries to trade or star a stock |
| `sign-up` | `method`: email-code, google, password | An account is made: with an emailed code, by a first Google sign-in, or (before codes) the password form |
| `sign-up-failed` | `reason`: missing-field, taken, rate-limit, security-check, error | The sign-up form is refused |
| `sign-in` | `method`: email-code, password, google | Someone signs in to an account they already have |
| `sign-in-failed` | `method`; `reason`: wrong-password, rate-limit, security-check, refused, error | A sign-in fails |
| `code-sent`, `code-resent` | `purpose`: signin, signup, password | A sign-in, sign-up or password code is emailed (resent: a new one from the code step) |
| `code-failed` | `purpose`; `reason`: wrong, expired, too-many, typo, blocked-domain, rate-limit, security-check, unavailable, error | A code isn't sent (typo, throwaway or dead domain, limits) or a code typed is refused |

### Trading

| Event | Data | When |
| --- | --- | --- |
| `trade-open` | `side`: buy, sell | Buy or Sell is pressed on a stock page |
| `order` | `side`; `source`: web; `queued`: true when placed while the market is closed | An order goes through |
| `first-order` | `queued` | The account's first order (checked once per browser) |
| `order-failed` | `side`; `reason`: not-enough-cash, not-enough-shares, signed-out, error | An order is refused |
| `order-cancel` | `result`: cancelled, already-filled | A waiting order is cancelled |
| `watchlist-add`, `watchlist-remove` | none | A stock is starred or unstarred |

### Finding things

| Event | Data | When |
| --- | --- | --- |
| `search-pick` | `from`: results, recent, movers; `position` | A search result is opened |
| `chart-range` | `range` | A chart range is chosen |
| `chart-type` | `type`: line, candles | The chart type is switched |
| `financials-open` | none | The Financials tab is opened |
| `filings-open` | none | The Filings tab is opened |
| `filing-click` | none | A filing is opened in the viewer |
| `filing-ask-ai` | `app`: Claude, ChatGPT, Gemini, copy | A filing is sent to an AI app, or its prompt copied |
| `filings-error` | none | Filings didn't load |
| `shareholding-open` | none | The Shareholding tab is opened |
| `movers-cap` | `cap`: large, mid, small | The company size on Explore's movers is switched |
| `map-universe` | `universe`: 50, 100, 500 | The Explore market map's index is switched |
| `map-sector-open` | none | A sector on the market map is opened (zoomed in, on larger screens and phones) |
| `map-stock-open` | none | A stock tile on the market map is tapped |
| `leaderboard-period` | `period` | The leaderboard period is switched |
| `portfolio-view` | `view`: total, today | The portfolio return view is switched |

### Settings

| Event | Data | When |
| --- | --- | --- |
| `theme-change` | `theme`: light, dark, system | The theme is changed |
| `profile-save` | `fields`: which settings changed, like `displayName` or `pattern` (never the new value) | Profile settings are saved |
| `password-add`, `google-link` | none | A sign-in method is added |
| `password-change` | none | A password is changed with an emailed code |
| `app-trades` | `mode`: autopilot, confirm | A connected app's trading mode is changed |
| `app-disconnect` | none | A connected app is removed |
| `api-key-create` | `scope` | An API key is made |
| `api-key-revoke` | none | An API key is turned off |
| `email-updates` | `on`: yes, no; `from`: settings, link | Product update emails are turned on or off, in Settings or from an email's unsubscribe link |

### Agents

| Event | Data | When |
| --- | --- | --- |
| `agent-app-pick` | `app`: claude, chatgpt, cursor, claude-code, other | An app is picked on /agents |
| `agent-copy` | `what`: prompt, server-address, setup-code; `app` | Something is copied on /agents |
| `agent-open-app` | `app`: Claude, ChatGPT | A Claude or ChatGPT chip in the /agents intro is pressed, opening that app with the prompt |
| `agent-connect-started` | `access`: read, trade (what the app asked for) | A signed-in person reaches an app's approval page |
| `agent-connect-finished` | `result`: allowed, denied; `access` | They answer it |

### The installed app and errors

| Event | Data | When |
| --- | --- | --- |
| `install-click` | `device`: ios, other | Install is pressed on the install card |
| `app-installed` | none | The browser reports Foursight was installed |
| `page-error` | none | A page crashed and showed "Something went wrong" |

## Campaign codes

Links we share in emails or posts add a short code instead of UTM tags:
`https://foursight.harshiyer.in/?r=c1`. Keep what each code means here, never in the link.

| Code | Campaign |
| --- | --- |
| `c1` | December 2026 comeback email to inactive sign-ups |

- The site reads `?r=` on the page a visitor lands on (codes are 1 to 12 letters or digits;
  anything else is ignored), sends that page view with `?r=<code>` kept, tags the visit with
  `campaign: <code>`, then removes `?r=` from the address bar so it isn't seen or copied into
  shared links. Code: `app/components/analytics/Umami.tsx`.
- To count visits from a campaign in Umami: Filter → Query → Contains → `r=c1`.
- To see what those visitors did (sign-ups, first orders): filter by the session property
  `campaign` is `c1` (session data works on every report, funnels and goals included).
- Pick the next code in order (`c2`, `c3`) and add it to this table before the link goes out.

## Volume

Late Nov to early Dec 2026 the site had about 15 visitors and about 100 page views a day
(Vercel Analytics), so roughly 3,000 page views and 1,000 to 2,000 events a month: under 5%
of the free plan. It stays inside the plan up to about 20 times today's traffic.

## Reading it in Umami

- **Funnels** (Reports → Funnel): `/` → `/signup` → event `sign-up`, and `/` → event
  `sign-in` → event `first-order`; `/agents` → event `agent-copy` → event
  `agent-connect-finished`; stock page → event `trade-open` → event `order`.
- **Goals** (Reports → Goals): `sign-up`, `first-order`, `agent-connect-finished`.
- **Retention** (Reports → Retention) for returning visitors week to week.
- **Events → Properties**: break `cta-click` down by `place`, `order-failed` by `reason`,
  `agent-copy` by `app`, `sign-in` by `method`.
