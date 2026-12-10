import { McpServer } from "@modelcontextprotocol/server";
import { Novum } from "novum-search";
import {
  ANNOTATIONS,
  DESCRIPTIONS,
  failureText,
  planNote,
  findSimilarWebsites,
  getWebsite,
  INSTRUCTIONS,
  listOutput,
  searchInput,
  searchNewWebsites,
  similarInput,
  websiteInput,
} from "./tools.js";
import { VERSION } from "./version.js";

const result = (data: Record<string, unknown>) => {
  const note = planNote(data);
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data) }, ...(note ? [{ type: "text" as const, text: note }] : [])],
    structuredContent: data,
  };
};
const failure = (e: unknown) => ({ isError: true, content: [{ type: "text" as const, text: failureText(e) }] });

/** The client reads NOVUM_SEARCH_API_KEY (and NOVUM_SEARCH_BASE_URL) from the environment. */
export function createServer(client: Novum = new Novum({ userAgent: `novum-search-mcp/${VERSION}` })): McpServer {
  const server = new McpServer(
    { name: "novum-search", title: "Novum Search", version: VERSION, websiteUrl: "https://novumsearch.com" },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    "search_new_websites",
    {
      title: "Search new websites",
      description: DESCRIPTIONS.search_new_websites,
      inputSchema: searchInput,
      outputSchema: listOutput,
      annotations: { ...ANNOTATIONS, title: "Search new websites" },
    },
    async (args) => {
      try {
        return result(await searchNewWebsites(client, args));
      } catch (e) {
        return failure(e);
      }
    },
  );

  server.registerTool(
    "find_similar_websites",
    {
      title: "Find similar websites",
      description: DESCRIPTIONS.find_similar_websites,
      inputSchema: similarInput,
      outputSchema: listOutput,
      annotations: { ...ANNOTATIONS, title: "Find similar websites" },
    },
    async (args) => {
      try {
        return result(await findSimilarWebsites(client, args));
      } catch (e) {
        return failure(e);
      }
    },
  );

  server.registerTool(
    "get_website",
    {
      title: "Get website details",
      description: DESCRIPTIONS.get_website,
      inputSchema: websiteInput,
      annotations: { ...ANNOTATIONS, title: "Get website details" },
    },
    async (args) => {
      try {
        return result(await getWebsite(client, args));
      } catch (e) {
        return failure(e);
      }
    },
  );

  return server;
}
