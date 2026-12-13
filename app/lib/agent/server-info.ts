import { DESCRIPTION, SITE_NAME, absolute } from "../site";

export const SERVER_INFO = { name: "foursight", title: SITE_NAME, version: "1.0.0", websiteUrl: absolute("/") };
export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export const INSTRUCTIONS =
  "Foursight gives read-only Indian stock market data: live NSE quotes in rupees, price history, company data (key stats, results, filings, shareholding, peers, delivery, insider trades, bulk and block deals), index levels and top movers. " +
  "Use search_stocks to find a symbol from a company name. The NSE trades 9:15 AM to 3:30 PM IST on trading days; outside those hours prices are the last traded price. " +
  `Index levels are points, not rupees. Data is for practice and information, not investment advice. ${DESCRIPTION}`;
