# Integrations

| Surface | Where | Status in this repository |
|---|---|---|
| Hosted MCP server | `https://novumsearch.com/mcp` (no key or API key), `https://novumsearch.com/mcp/oauth` (sign-in, ChatGPT / Claude) | Part of the service |
| Account, API keys, connected apps | [novumsearch.com/search/account](https://novumsearch.com/search/account) | Part of the service, see [authentication.md](authentication.md) |
| Local MCP adapter | [`packages/mcp`](../packages/mcp), npm `novum-search-mcp` | Open source |
| Claude Code / Claude plugin | [`plugins/claude`](../plugins/claude) | Open source, marketplace in this repo |
| ChatGPT / Codex plugin | [`plugins/openai`](../plugins/openai) | Open source, Codex marketplace in this repo |
| Agent Skills | [`skills/`](../skills) | Open source, any skills-compatible agent |
| Python SDK | [`packages/python`](../packages/python), PyPI `novum-search` | Open source |
| TypeScript SDK + CLI | [`packages/typescript`](../packages/typescript), npm `novum-search` | Open source |
| OpenAPI | [`openapi/openapi.yaml`](../openapi/openapi.yaml) | For code generators and API tools |
| MCP Registry | [`server.json`](../server.json) | Remote server entry |

## Agents without MCP

Any agent that can run shell commands can use the CLI. JSON goes to stdout, progress to stderr, and exit codes are
stable:

```bash
npx -y novum-search "new observability startups" --discovered 30d --json
```

| Exit code | Meaning |
|---|---|
| 0 | Results found |
| 1 | No results (or the website in `--website` / `--similar` was not found or unreadable) |
| 2 | Usage error |
| 3 | API error |
| 4 | Rate limited |
| 5 | Service unreachable |
| 6 | API key rejected (`NOVUM_SEARCH_API_KEY` or `--api-key`) |
| 7 | Monthly limit reached |

## Function calling with any LLM

The SDKs are small enough to wrap as a tool. See [`examples/typescript/agent_tool.ts`](../examples/typescript/agent_tool.ts)
for a JSON-schema tool definition you can pass to the function-calling API of OpenAI, Anthropic, Google or any
OpenAI-compatible model.

## LangChain, LlamaIndex and other frameworks

Use the MCP adapter of your framework with the hosted URL, or wrap `Novum.search` as a tool. A dedicated package is
not planned until there is demand: open an issue if you need one.
