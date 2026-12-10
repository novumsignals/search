#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createServer } from "./server.js";
import { VERSION } from "./version.js";

const arg = process.argv[2];
if (arg === "--version" || arg === "-v") {
  process.stdout.write(`${VERSION}\n`);
} else if (arg === "--help" || arg === "-h") {
  process.stdout.write(
    `novum-search-mcp ${VERSION} — local stdio MCP server for Novum Search (https://novumsearch.com)\n\n` +
      "Prefer the hosted server when your client supports remote MCP: https://novumsearch.com/mcp\n" +
      "Configure a client with:  npx -y novum-search-mcp\n" +
      "Environment:\n" +
      "  NOVUM_SEARCH_API_KEY   optional API key (nsk_...) from https://novumsearch.com/search/account for your own\n" +
      "                         limits. Without it, limits count per IP address.\n" +
      "  NOVUM_SEARCH_BASE_URL  default https://novumsearch.com\n",
  );
} else {
  // serveStdio picks the protocol era from the opening message: 2026-07-28 (server/discover) or a legacy
  // initialize handshake; the factory builds the same tools for both
  serveStdio(() => createServer(), { onerror: (e) => process.stderr.write(`novum-search-mcp: ${e.message}\n`) });
}
