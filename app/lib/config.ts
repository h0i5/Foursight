/** Backend base URL. Set NEXT_PUBLIC_API_URL to point the app at another backend, such as a local one. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "https://foursight-backend.harshiyer.workers.dev/api/v1";
export const MCP_SERVER_URL = process.env.NEXT_PUBLIC_MCP_URL ?? "https://foursight-backend.harshiyer.workers.dev/mcp";
