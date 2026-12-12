import { json } from "@/app/lib/agent/http";
import { absolute } from "@/app/lib/site";

export const dynamic = "force-static";

/** API catalog (RFC 9727): the APIs agents can use on Foursight. */
export function GET() {
  return json(
    {
      linkset: [
        {
          anchor: absolute("/mcp"),
          "service-desc": [{ href: absolute("/.well-known/mcp/server-card.json"), type: "application/json" }],
          "service-doc": [{ href: absolute("/llms-full.txt"), type: "text/markdown" }],
          status: [{ href: absolute("/mcp/health"), type: "application/json" }],
        },
        {
          anchor: absolute("/.well-known/search"),
          "service-doc": [{ href: absolute("/llms.txt"), type: "text/markdown" }],
        },
      ],
    },
    "application/linkset+json",
  );
}
