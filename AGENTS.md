# AGENTS.md

Instructions for AI coding agents working in this repository. (To *use* Novum Search from an agent, see
`skills/novum-search/SKILL.md` and `docs/mcp.md`.)

## What this repository is

Open-source clients of the proprietary Novum Search API (`https://novumsearch.com`). There is no backend code here and
there must never be: no crawler, ranking, index access, credentials or internal hostnames.

| Path | Contents | Check |
|---|---|---|
| `packages/python` | PyPI `novum-search` (httpx only) | `ruff check . && ruff format --check . && mypy && pytest` |
| `packages/typescript` | npm `novum-search`: SDK + CLI (no runtime deps) | `npm run typecheck -w novum-search && npm test -w novum-search` |
| `packages/mcp` | npm `novum-search-mcp`: stdio MCP server | `npm run build -w novum-search && npm run build -w novum-search-mcp && npm test -w novum-search-mcp` |
| `plugins/claude`, `plugins/openai` | Plugin packages | `claude plugin validate --strict plugins/claude`, `node scripts/validate-openai-plugin.mjs` |
| `skills/` | Agent Skills (source of truth) | `node scripts/check-skills-sync.mjs` |
| `openapi/openapi.yaml` | Public API contract | keep in step with the SDKs |

## Rules

- The API contract is `openapi/openapi.yaml`. Don't add parameters, endpoints, auth or limits the API doesn't have.
- Python supports 3.9+: `from __future__ import annotations`, `typing.Optional/List`.
- TypeScript targets Node 20+, ESM source, dual ESM/CJS build via tsup.
- The MCP adapter's tool names, schemas and outputs mirror the hosted server. Change both or neither.
- Edit skills in `skills/` only, then `node scripts/check-skills-sync.mjs --write`.
- Tests must not hit the network unless they are the opt-in live tests (`NOVUM_SEARCH_LIVE=1`).
- Don't bump versions or publish; releases are cut by maintainers through `.github/workflows/release-*.yml`.
- Docs: plain, short sentences; real examples only (run them); never call the search engine itself open source.
