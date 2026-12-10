<p align="center">
  <a href="https://novumsearch.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/wordmark-dark.svg">
      <img src="assets/wordmark-light.svg" alt="Novum Search" width="360">
    </picture>
  </a>
</p>

<h3 align="center">Search everything new.</h3>

<p align="center">
  A search engine for the newest websites on the internet: for people, scripts and AI agents.
</p>

<p align="center">
  <a href="https://novumsearch.com"><b>Try it live</b></a> ·
  <a href="docs/api.md">API</a> ·
  <a href="docs/mcp.md">MCP</a> ·
  <a href="packages/python">Python</a> ·
  <a href="packages/typescript">TypeScript & CLI</a>
</p>

<p align="center">
  <a href="https://pypi.org/project/novum-search/"><img alt="PyPI" src="https://img.shields.io/pypi/v/novum-search?label=pypi&color=0B9E62"></a>
  <a href="https://www.npmjs.com/package/novum-search"><img alt="npm" src="https://img.shields.io/npm/v/novum-search?label=npm&color=0B9E62"></a>
  <a href="https://github.com/novumsignals/search/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/novumsignals/search/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license (clients)" src="https://img.shields.io/badge/clients-MIT-0B9E62"></a>
</p>

```bash
npx novum-search "browser-based developer tools" --discovered 30d --limit 3
```

```text
about 11,000 results · showing 3 · discovered in the last 30 days
1. DevTools — prodevkit.app
   All-in-one privacy-first in-browser developer toolkit offering JSON tools, encoding/decoding, hashing, and API testing without local installs.
   https://prodevkit.app · discovered 2026-12-02 · registered 2026-12-02

2. Offwire — offwire.dev
   Offwire provides browser-based, offline developer tools that format, decode, validate, and diff data without any network access, ensuring data never leaves the user's machine.
   https://offwire.dev · discovered 2026-12-03 · registered 2026-12-03

3. DevEngineerLab — devengineerlab.com
   DevEngineerLab offers browser-based, local-processing developer tools to inspect, validate, and transform data, JSON, APIs, HTTP requests, schemas, and webhooks without requiring an account.
   https://devengineerlab.com · discovered 2026-11-21 · registered 2026-09-30
```

<sub>Real output from 2026-12-08. Results are automated summaries of third-party websites, not endorsements.</sub>

Free to try with no signup. Novum Search finds websites shortly after they appear on the internet, reads each one
with AI, and lets you search them by describing what you are looking for. **[Get a free API key](https://novumsearch.com/search/account)**
for your own limits, or connect ChatGPT and Claude with your account.

## Why Novum Search

General web search ranks the established web. Novum Search indexes **what is new**:

- **Recently launched websites**: sites enter the index as soon as they get their first TLS certificate.
- **Emerging products and businesses**: startups, SaaS tools, shops and local businesses before they rank anywhere else.
- **New developer tools**: libraries, APIs and dev utilities with their own new domain.
- **Search by meaning**: "privacy-first analytics for Shopify stores" works; keywords are optional.
- **Filters that matter for new sites**: discovery window, country or city, technologies used, pages a site has.
- **Built for agents**: an MCP server, a CLI with JSON/CSV output, and typed SDKs.

<p align="center"><img src="assets/screenshot-search.png" alt="Novum Search results for 'new developer tools'" width="760"></p>

### Discovery date ≠ launch date

Every result carries two dates. Neither is a confirmed launch date:

| Field | Meaning |
|---|---|
| `discovered_at` | When Novum Search first saw the website (first certificate seen and site analysed). |
| `registered_at` | When the domain was registered (RDAP), when known. Old domains can host brand-new sites. |

A product can be older than its new website, and a new website can sit on an old domain. Summaries are written
automatically and not verified by a person. Check the website itself before you rely on a fact.

## Quickstart

**cURL**

```bash
curl -s "https://novumsearch.com/api/public/search?q=new+robotics+companies" | jq '.results[] | {domain, discovered_at, summary}'
```

**Python** ([docs](packages/python))

```bash
pip install novum-search
```

```python
from novum_search import Novum

client = Novum()  # reads NOVUM_SEARCH_API_KEY when set; works without it too
results = client.search("new robotics companies", country="de")

for r in results:
    print(r.domain, r.discovered_at.date(), r.summary)
```

**TypeScript** ([docs](packages/typescript))

```bash
npm install novum-search
```

```ts
import { Novum } from "novum-search";

const client = new Novum(); // reads NOVUM_SEARCH_API_KEY when set; works without it too
const { results } = await client.search("new robotics companies", { discoveredWithin: "30d" });
```

**CLI**

```bash
npx novum-search "quantum computing" --json
npx novum-search "new developer tools" --limit 20 --md
npx novum-search --discovered 1d --country de --csv > new-in-germany.csv
npx novum-search --similar linear.app
export NOVUM_SEARCH_API_KEY=nsk_...   # optional: your own limits (SDKs, CLI, local MCP)
```

## MCP: Novum Search in your AI agent

One hosted server, two URLs:

```text
https://novumsearch.com/mcp/oauth   # ChatGPT, Claude: sign in with your Novum Search account (OAuth)
https://novumsearch.com/mcp         # agents and scripts: no key to try, or with an API key
```

<p>
  <a href="https://cursor.com/en/install-mcp?name=novum-search&config=eyJ1cmwiOiJodHRwczovL25vdnVtc2VhcmNoLmNvbS9tY3AifQ%3D%3D"><img alt="Add to Cursor" src="https://img.shields.io/badge/Add_to-Cursor-0A0D13?style=for-the-badge"></a>
  <a href="https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522novum-search%2522%252C%2522type%2522%253A%2522http%2522%252C%2522url%2522%253A%2522https%253A%252F%252Fnovumsearch.com%252Fmcp%2522%257D"><img alt="Add to VS Code" src="https://img.shields.io/badge/Add_to-VS_Code-0B9E62?style=for-the-badge"></a>
</p>

| Client | Setup |
|---|---|
| Claude (web, desktop) | Customize → Connectors → Add custom connector → URL `https://novumsearch.com/mcp/oauth` → Connect, sign in, Allow |
| ChatGPT | Developer mode → create an app with MCP server URL `https://novumsearch.com/mcp/oauth`, authentication OAuth (directory listing pending) |
| Claude Code | `claude mcp add --transport http novum-search https://novumsearch.com/mcp` (add `--header "Authorization: Bearer $NOVUM_SEARCH_API_KEY"` for your own limits) |
| Claude Code plugin | `claude plugin marketplace add novumsignals/search` then `claude plugin install novum-search@novum-search` (signs in with your account) |
| Codex | `codex mcp add novum-search --url https://novumsearch.com/mcp` |
| Cursor | `~/.cursor/mcp.json`: `{"mcpServers": {"novum-search": {"url": "https://novumsearch.com/mcp"}}}` |
| VS Code | `.vscode/mcp.json`: `{"servers": {"novum-search": {"type": "http", "url": "https://novumsearch.com/mcp"}}}` |
| stdio-only clients | `npx -y novum-search-mcp` ([local adapter](packages/mcp)) |

Three read-only tools:

| Tool | What it does |
|---|---|
| `search_new_websites` | Plain-language search, optionally limited by `discovered_within`, `country`, `city`, `technologies` |
| `find_similar_websites` | Competitors and look-alikes of a domain |
| `get_website` | What Novum Search knows about one website: summary, category, location, technologies, dates |

Try: *"Find developer tools launched in the last 30 days that run entirely in the browser, as a table with their
discovery dates."* More in [docs/mcp.md](docs/mcp.md) (including [API keys in each client](docs/mcp.md#with-an-api-key))
and [docs/integrations.md](docs/integrations.md).

## Agent skills and plugins

- [`skills/`](skills): [Agent Skills](https://agentskills.io) that teach agents when to use Novum Search,
  how to keep source URLs and how to tell discovery dates from launch dates. They work with MCP or the CLI.
- [`plugins/claude`](plugins/claude): Claude Code / Claude plugin (MCP + skills).
- [`plugins/openai`](plugins/openai): ChatGPT and Codex plugin (MCP + skills).

## API

| Endpoint | Purpose |
|---|---|
| `GET /api/public/search?q=` | Search by meaning (a domain as `q` finds similar websites) |
| `GET /api/public/search-advanced?q=&disc=&loc=&tech=…` | Search with filters, or list the newest matches without `q` |
| `GET /api/public/search-detail?domain=` | Details of one website |
| `GET /api/public/search-facet?field=&q=` | Valid filter values (technologies, places, pages, linked domains) |

Reference: [docs/api.md](docs/api.md) · OpenAPI: [openapi/openapi.yaml](openapi/openapi.yaml)

### API key

Searching works without a key, with limits per IP address. For your own limits, get a free key from
[your account](https://novumsearch.com/search/account) and set it once:

```bash
export NOVUM_SEARCH_API_KEY=nsk_...
```

The SDKs, the CLI and the local MCP adapter pick it up and send it as `Authorization: Bearer nsk_…`; with `curl`, send
the header yourself. ChatGPT and Claude sign in through `https://novumsearch.com/mcp/oauth` instead of a key.

Over a rate limit the API answers `429` with `Retry-After` (the SDKs retry it when the wait is short). Each request
returns at most 10 results and each query at most 100. Limits, the `hidden` field and the OAuth endpoints for client
developers: [docs/authentication.md](docs/authentication.md).

Links: [Sign in / account](https://novumsearch.com/search/login) · [API keys](https://novumsearch.com/search/account#keys) ·
[Connected apps](https://novumsearch.com/search/account#apps) · [API and MCP overview](https://novumsearch.com/search/mcp)

## Examples

| Example | |
|---|---|
| [New AI developer tools](examples/python/new_ai_dev_tools.py) | discovery window + JSON |
| [Robotics companies in Europe](examples/python/robotics_europe.py) | several countries, deduplicated |
| [Alternatives to a product](examples/typescript/alternatives.ts) | similar websites |
| [Quantum computing](examples/cli/quantum.sh) | CLI + Markdown |
| [Daily discovery digest](examples/python/daily_digest.py) | yesterday's new sites as Markdown |
| [Export to CSV](examples/cli/export_csv.sh) | CLI + CSV |
| [Agent with tool calling](examples/typescript/agent_tool.ts) | the SDK as a tool for any LLM |

## FAQ

**How new is "new"?** A website enters the index after Novum Search first sees it and has read it. Use
`discovered_within` (`1d`, `7d`, `30d`, `90d`) to keep only recent discoveries.

**Is every result a startup?** No. The index covers business websites of every kind: products, shops, agencies,
local businesses, directories. Describe what you want precisely, and verify on the site itself.

**Which languages?** Queries in any language work; English matches best. Websites are in many languages.

**Can I get more than 100 results per query, or higher limits?** More than 100 results per query is not available
through the public API today. For higher limits, write to us through
[novumsearch.com/search/mcp](https://novumsearch.com/search/mcp#support), or open an issue to tell us what you are
building.

**Why don't I see websites from the last days?** Depending on your access, websites discovered in the last 30 days
can be left out; the answer says how many in `hidden`.

**My website is listed and I want it removed.** See [novumsearch.com/search/terms](https://novumsearch.com/search/terms)
for how to contact us.

## Contributing

Bug reports, examples and integrations are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). Security issues:
[SECURITY.md](SECURITY.md). Search quality feedback (a query that should find something it doesn't) is the most
useful issue you can open.

## License

The code in this repository is [MIT](LICENSE). The Novum Search service, its index and its data are proprietary
and provided under the [terms of service](https://novumsearch.com/search/terms).
