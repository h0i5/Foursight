/**
 * Where the Foursight API lives. Set NEXT_PUBLIC_API_URL to point the site at
 * another backend, for example http://localhost:8787 while running the Worker
 * locally. No trailing slash and no /api/v1.
 */
export const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "https://foursight-backend.harshiyer.workers.dev"
).replace(/\/+$/, "");

export const API_V1 = `${API_BASE}/api/v1`;
export const API_V2 = `${API_BASE}/api/v2`;
