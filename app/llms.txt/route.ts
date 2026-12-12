import { llmsTxt } from "@/app/lib/agent/content";
import { text } from "@/app/lib/agent/http";

export const dynamic = "force-static";

export function GET() {
  return text(llmsTxt(), "text/markdown", 86400);
}
