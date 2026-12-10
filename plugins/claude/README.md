# Novum Search plugin for Claude Code and Claude

Search the newest websites on the internet from Claude: newly launched products, startups, businesses and developer
tools, by meaning, with discovery-date and location filters.

## Install

Claude Code:

```bash
claude plugin marketplace add novumsignals/search
claude plugin install novum-search@novum-search
```

or inside a session: `/plugin marketplace add novumsignals/search`, then `/plugin install novum-search@novum-search`.

## What it adds

- **MCP server** `novum-search` → `https://novumsearch.com/mcp/oauth` (hosted, read-only, sign-in with your Novum
  Search account):
  `search_new_websites`, `find_similar_websites`, `get_website`.
- **Skills**: `novum-search` (when and how to search, freshness rules), `find-emerging-competitors`,
  `new-website-digest`.

No API key to paste. The first time a tool runs, Claude asks you to authenticate (in Claude Code: `/mcp` →
`novum-search` → Authenticate): a Novum Search window opens, you sign in with Google or an email link (a free account
is created on first sign-in) and press **Allow**. Calls then use your account's limits; see and disconnect the
connection at [novumsearch.com/search/account](https://novumsearch.com/search/account#apps). Limits:
[docs/authentication.md](../../docs/authentication.md#rate-limits).

Prefer no account? Add the open server instead: `claude mcp add --transport http novum-search https://novumsearch.com/mcp`.

## Try

- "What new AI tools for accountants appeared in the last 30 days? Table with links and first-seen dates."
- "Find new competitors of linear.app and say how each differs."
- "New robotics companies in Germany discovered this quarter."
- "Weekly digest of new developer tools that run in the browser."

## Privacy

Queries are sent to Novum Search and logged as described in the
[privacy policy](https://novumsearch.com/search/privacy). Terms: https://novumsearch.com/search/terms.
