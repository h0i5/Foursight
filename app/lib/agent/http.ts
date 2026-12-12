import { absolute } from "../site";
import { tokenEstimate } from "./content";

/** Agent files are public and read-only, so any site may fetch them. */
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, x-markdown-tokens",
};

export function markdown(body: string, opts: { status?: number; canonical?: string; maxAge?: number } = {}) {
  const headers: Record<string, string> = {
    "Content-Type": "text/markdown; charset=utf-8",
    "x-markdown-tokens": String(tokenEstimate(body)),
    Vary: "Accept",
    "Cache-Control": `public, max-age=0, s-maxage=${opts.maxAge ?? 60}, stale-while-revalidate=300`,
    ...CORS,
  };
  if (opts.canonical) headers.Link = `<${absolute(opts.canonical)}>; rel="canonical"`;
  return new Response(body, { status: opts.status ?? 200, headers });
}

export function json(data: unknown, contentType = "application/json", maxAge = 3600) {
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": `${contentType}; charset=utf-8`,
      "Cache-Control": `public, max-age=300, s-maxage=${maxAge}`,
      ...CORS,
    },
  });
}

export function text(body: string, contentType = "text/plain", maxAge = 3600) {
  return new Response(body, {
    headers: {
      "Content-Type": `${contentType}; charset=utf-8`,
      "Cache-Control": `public, max-age=300, s-maxage=${maxAge}`,
      ...CORS,
    },
  });
}

export const preflight = () => new Response(null, { status: 204, headers: CORS });
