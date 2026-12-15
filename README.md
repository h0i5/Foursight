# Foursight

Paper trading for the Indian stock market. Buy and sell NSE-listed stocks at live prices with ₹2.5 lakh of virtual money.

**[foursight.harshiyer.in](https://foursight.harshiyer.in)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/landing-desktop-dark.webp">
  <img alt="Foursight landing page" src="docs/screenshots/landing-desktop-light.webp">
</picture>

Foursight is free and open source. No real money goes in or out, and no card is needed. It is for practice only: it is not a broker and does not give investment advice.

## Features

- **Trading:** market orders fill at the live NSE price. Orders placed while the market is closed fill at the next open and can be cancelled until then.
- **Trade charges:** the order form estimates the taxes and fees the same delivery trade would cost at a real broker.
- **Portfolio:** holdings, cash, day's and overall P&L, realised profit and order history. Stock splits and bonus issues are applied on the ex-date.
- **Stock pages:** price charts, key stats, quarterly results, exchange filings, shareholding, peers, delivery, insider trades, and bulk and block deals for over 2,000 NSE stocks.
- **Explore:** every listed stock in one place, with a market map by sector and the day's biggest gainers and losers.
- **Indices:** live levels and charts for the Nifty 50, Sensex, Bank Nifty, Fin Nifty and Nifty Midcap Select.
- **Watchlists:** follow stocks you don't hold yet.
- **Mobile:** installs to the home screen as an app, in light or dark.

## For agents

Claude, ChatGPT, Cursor and other MCP clients can connect to a Foursight account over OAuth. With the account owner's permission, they can read prices and the portfolio and place practice trades. Personal API keys are also available in Settings.

A separate read-only MCP server for market and company data needs no sign-in. Setup and the full tool list are at [foursight.harshiyer.in/agents](https://foursight.harshiyer.in/agents) and in [llms.txt](https://foursight.harshiyer.in/llms.txt).

## Screenshots

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-desktop-dark.webp">
        <img alt="Dashboard" src="docs/screenshots/dashboard-desktop-light.webp">
      </picture>
      <p align="center">Dashboard</p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/stock-desktop-dark.webp">
        <img alt="Stock page" src="docs/screenshots/stock-desktop-light.webp">
      </picture>
      <p align="center">Stock page</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/portfolio-desktop-dark.webp">
        <img alt="Portfolio" src="docs/screenshots/portfolio-desktop-light.webp">
      </picture>
      <p align="center">Portfolio</p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/explore-desktop-dark.webp">
        <img alt="Explore" src="docs/screenshots/explore-desktop-light.webp">
      </picture>
      <p align="center">Explore</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/index-desktop-dark.webp">
        <img alt="Nifty 50" src="docs/screenshots/index-desktop-light.webp">
      </picture>
      <p align="center">Nifty 50</p>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/agents-desktop-dark.webp">
        <img alt="Foursight for agents" src="docs/screenshots/agents-desktop-light.webp">
      </picture>
      <p align="center">For agents</p>
    </td>
  </tr>
</table>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-phone-dark.webp">
    <img alt="Dashboard on a phone" src="docs/screenshots/dashboard-phone-light.webp" width="200">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/stock-phone-dark.webp">
    <img alt="Stock page on a phone" src="docs/screenshots/stock-phone-light.webp" width="200">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/portfolio-phone-dark.webp">
    <img alt="Portfolio on a phone" src="docs/screenshots/portfolio-phone-light.webp" width="200">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/index-phone-dark.webp">
    <img alt="Nifty 50 on a phone" src="docs/screenshots/index-phone-light.webp" width="200">
  </picture>
</p>

## Stack

- **Site:** Next.js on Vercel (this repository).
- **API:** Hono on Cloudflare Workers, with D1 for accounts and orders.
- **Market data:** Groww, with Yahoo Finance as a fallback. Company data and filings come from NSE.
- **Charts:** TradingView Lightweight Charts.

## Running locally

```bash
npm ci
npm run dev
```

The site runs at `http://localhost:3000` and uses the live API by default. Set `NEXT_PUBLIC_API_URL` to point it at another backend.

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Every page must load with no layout shift, and the Load check workflow enforces it.

## License

[MIT](LICENSE). Built by [h0i5](https://harshiyer.in).
