// Novum Search as a function-calling tool for any LLM. `tool` is a JSON-schema definition accepted by the
// OpenAI, Anthropic and Google function-calling APIs (rename `parameters` to `input_schema` for Anthropic);
// `runTool` executes a call and returns text for the model.
//   npm install novum-search
//   npx tsx agent_tool.ts
import { Novum, RateLimitError } from "novum-search";

export const tool = {
  name: "search_new_websites",
  description:
    "Search newly discovered websites (products, startups, businesses, developer tools) by meaning. " +
    "discovered_at = first seen by Novum Search, not a launch date. Always cite the URL.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "What to find, in plain language" },
      discovered_within: { type: "string", enum: ["1d", "7d", "30d", "90d"] },
      country: { type: "string", description: "ISO 3166-1 alpha-2 code, e.g. de" },
    },
    required: ["query"],
  },
} as const;

const client = new Novum({ userAgent: "my-agent/1.0" });

export async function runTool(args: { query: string; discovered_within?: "1d" | "7d" | "30d" | "90d"; country?: string }) {
  try {
    const res = await client.search(args.query, { discoveredWithin: args.discovered_within, country: args.country });
    return JSON.stringify(
      res.results.map((r) => ({ name: r.name, url: r.url, summary: r.summary, first_seen: r.discoveredAt })),
    );
  } catch (e) {
    if (e instanceof RateLimitError) return `Rate limited; retry in ${e.retryAfter ?? 60} seconds.`;
    return `Search failed: ${(e as Error).message}`;
  }
}

// Demo: what the model would receive for one call
console.log(await runTool({ query: "AI receptionist for dental clinics", discovered_within: "90d" }));
