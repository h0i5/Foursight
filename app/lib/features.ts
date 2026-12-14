/**
 * Switches for parts of the site that are paused but kept.
 *
 * LEADERBOARD: soft-dropped on Dec 14, 2026. While false, nothing on the site links to the
 * leaderboard, /leaderboard answers 404 and it is left out of the sitemap and llms.txt,
 * and the For agents page and llms.txt stop listing the get_leaderboard MCP tool (the tool still works).
 * The page, the API calls, the server routes and the Settings privacy toggle all stay.
 * To bring it back, set this to true (and put "/leaderboard" back in scripts/load-check.mjs).
 */
export const LEADERBOARD = false;
