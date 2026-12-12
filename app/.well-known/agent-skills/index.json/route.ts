import { createHash } from "node:crypto";
import { skillMd } from "@/app/lib/agent/content";
import { json } from "@/app/lib/agent/http";
import { absolute } from "@/app/lib/site";

export const dynamic = "force-static";

/** Agent Skills discovery index (agentskills.io, v0.2.0). The digest is of the SKILL.md it serves. */
export function GET() {
  const digest = createHash("sha256").update(skillMd(), "utf8").digest("hex");
  return json({
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: [
      {
        name: "foursight",
        type: "skill-md",
        description: "Look up live NSE stock prices, index levels and top movers, and practise trading Indian stocks with virtual money.",
        url: absolute("/.well-known/agent-skills/foursight/SKILL.md"),
        digest: `sha256:${digest}`,
      },
    ],
  });
}
