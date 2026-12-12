import { markdownFor } from "@/app/lib/agent/content";
import { markdown, preflight } from "@/app/lib/agent/http";

/**
 * The Markdown version of a public page. Reached by asking for a page with
 * "Accept: text/markdown", or by adding ".md" to its address (see next.config.mjs).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const segments = (await params).path ?? [];
  const page = await markdownFor(segments);
  const canonical = "/" + segments.map((s) => s.replace(/\.md$/i, "")).filter((s) => s !== "index").join("/");
  return markdown(page.body, { status: page.status, canonical, maxAge: page.status === 200 ? 60 : 300 });
}

export const OPTIONS = preflight;
