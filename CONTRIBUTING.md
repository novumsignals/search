# Contributing

Thanks for helping. This repository holds the **open-source clients** of Novum Search (SDKs, CLI, MCP adapter,
plugins, skills, examples, docs). The search engine, crawler, index and ranking are proprietary and not here, so
issues about result quality are welcome but fixes to them happen on our side.

## Good first contributions

- A runnable example for a use case we don't cover yet (`examples/`)
- An integration guide for an agent framework or MCP client (`docs/integrations.md`)
- A query that should find something it doesn't (issue template "Search quality")
- Bug fixes in the SDKs, CLI or MCP adapter

## Development

Requirements: Node 20+, Python 3.9+.

```bash
npm install                 # TypeScript SDK + CLI + MCP adapter (npm workspaces)
npm run typecheck && npm test && npm run build

cd packages/python
python -m venv .venv && . .venv/bin/activate
pip install -e '.[dev]'
ruff check . && ruff format --check . && mypy && pytest
```

Live tests call the real API a few times and are opt-in: `NOVUM_SEARCH_LIVE=1 pytest -m live`,
`npm run test:live -w novum-search`. Keep them small: the API is rate-limited per IP.

Repository checks:

```bash
node scripts/check-docs.mjs            # relative links in Markdown
node scripts/check-skills-sync.mjs     # plugin skill copies match skills/ (--write to sync)
node scripts/validate-openai-plugin.mjs
claude plugin validate --strict --profile directory plugins/claude
```

## Rules

- **Don't invent API features.** Clients follow the public contract in `openapi/openapi.yaml`. If you need something
  the API doesn't have, open an issue first.
- Keep dependencies minimal: the Python SDK depends only on `httpx`, the TypeScript SDK on nothing.
- Skills are edited in `skills/` and copied into `plugins/*/skills/` with `node scripts/check-skills-sync.mjs --write`.
- The MCP tool names, inputs and outputs of `packages/mcp` must stay identical to the hosted server's.
- Commits: [Conventional Commits](https://www.conventionalcommits.org) (`feat(python): ...`, `fix(cli): ...`).
- Never commit secrets, `.env` files or data dumps.

## License

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
