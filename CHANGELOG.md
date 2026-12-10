# Changelog

All notable changes to the clients in this repository. Versions follow [SemVer](https://semver.org).

## 0.1.1 (npm: `novum-search`, `novum-search-mcp`)

- First npm release through GitHub Actions trusted publishing, with provenance. No code changes since 0.1.0.

## 0.1.0

On npm since 2026-12-10; the Python package `novum-search` starts at 0.1.0 on PyPI.

First public release.

- `novum-search` (PyPI): sync and async clients, typed models, filters, paging, retries, typed errors.
- `novum-search` (npm): TypeScript client and `novum-search` CLI (text, JSON, JSONL, Markdown, CSV).
- `novum-search-mcp` (npm): local stdio MCP server with `search_new_websites`, `find_similar_websites`, `get_website`.
- Claude Code / Claude plugin and ChatGPT / Codex plugin (hosted MCP + skills); they connect to
  `https://novumsearch.com/mcp/oauth` and sign in with a Novum Search account (OAuth).
- Docs: use without a key, API keys and connected apps (OAuth) in `docs/authentication.md`; optional bearer key in the OpenAPI.
- Docs: limits, monthly usage (`402`, `X-Quota-*` headers) and left-out newest websites (`hidden`, `locked`) in
  `docs/authentication.md`, `docs/api.md`, `docs/mcp.md` and the OpenAPI; skills tell the user about them.
- SDKs, CLI and local MCP adapter: optional API key (`api_key` / `apiKey`, `--api-key`, or `NOVUM_SEARCH_API_KEY`),
  `AuthenticationError` (401) and `QuotaExceededError` (402), `response.hidden` and `website.locked` for left-out
  newest websites; CLI exit codes `6` (key rejected) and `7` (monthly limit reached).
- Safety: an API key is sent only over HTTPS (or to localhost); the CLI strips terminal control characters from
  website text, `--csv` neutralises cells that would start a spreadsheet formula and `--md` escapes links, images and
  HTML in website text.
- Agent skills: `novum-search`, `find-emerging-competitors`, `new-website-digest`.
- OpenAPI description of the public API, MCP Registry `server.json`, examples.
