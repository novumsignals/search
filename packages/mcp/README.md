# novum-search-mcp

Local (stdio) MCP server for [Novum Search](https://novumsearch.com): search the newest websites on the internet
from any MCP client.

**Prefer the hosted server** when your client supports remote MCP: `https://novumsearch.com/mcp` (same
tools, see [docs/mcp.md](https://github.com/novumsignals/search/blob/main/docs/mcp.md)). Use this package when your
client only runs local servers, or when you want calls to come from your own IP address and rate-limit budget.

```json
{
  "mcpServers": {
    "novum-search": { "command": "npx", "args": ["-y", "novum-search-mcp"] }
  }
}
```

Claude Code: `claude mcp add novum-search -- npx -y novum-search-mcp` ·
Codex: `codex mcp add novum-search -- npx -y novum-search-mcp`

### API key

Without a key the server works anonymously, with limits per IP address (a few calls a day); when websites
discovered in the last 30 days are left out, results say how many in `hidden`. With a key from
[your account](https://novumsearch.com/search/account), calls use your own limits:

```json
{
  "mcpServers": {
    "novum-search": {
      "command": "npx",
      "args": ["-y", "novum-search-mcp"],
      "env": { "NOVUM_SEARCH_API_KEY": "nsk_..." }
    }
  }
}
```

Claude Code: `claude mcp add novum-search -e NOVUM_SEARCH_API_KEY=nsk_... -- npx -y novum-search-mcp`.

## Tools

| Tool | Arguments |
|---|---|
| `search_new_websites` | `query`, optional `discovered_within` (`1d`/`7d`/`30d`/`90d`), `country`, `city`, `technologies`, `offset` |
| `find_similar_websites` | `domain`, optional `offset` |
| `get_website` | `domain` |

Read-only. Supports MCP `2026-07-28` and the `initialize` handshake of earlier versions (official
TypeScript SDK v2). Node 20+. Environment: `NOVUM_SEARCH_API_KEY` (optional), `NOVUM_SEARCH_BASE_URL` (API address).

MIT licensed. The Novum Search service itself is proprietary.
