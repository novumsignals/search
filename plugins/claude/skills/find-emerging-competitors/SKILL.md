---
name: find-emerging-competitors
description: Find new and emerging competitors or alternatives of a product, company or website using Novum Search similarity search and recency filters. Use when the user asks who is competing with X, for new alternatives to a tool, for look-alikes of a website, or to monitor a market for new entrants.
license: MIT
---

# Find emerging competitors

Uses Novum Search (MCP tools `find_similar_websites`, `search_new_websites`, `get_website`; or the CLI
`npx -y novum-search`). Follow the rules of the `novum-search` skill: URLs for every site, "first seen" not
"launched", summaries are unverified.

## Steps

1. **Pin the reference.** Get the reference domain from the user (ask only if no product or domain is named).
   Call `get_website` on it, or `find_similar_websites` directly if it is not indexed. If the site cannot be read,
   describe the product in one sentence and use `search_new_websites` instead.
2. **Similar websites.** `find_similar_websites(domain)`; take a second page (`offset: 10`) for crowded markets.
3. **Describe-and-search.** Write 2–3 one-sentence descriptions of what the reference does for whom, and run
   `search_new_websites` with `discovered_within: "90d"` (or `30d` for "the last month"). Add `country` when the
   user cares about a market.
4. **Merge and filter.** Deduplicate by domain, drop the reference itself, directories and listicles (unless asked),
   and sites that only share a keyword. For the 3–5 most relevant, call `get_website` to confirm what they sell.
5. **Report.** A table: Name · URL · what it offers (your words) · how it differs from the reference · first seen.
   Mark entries you could not confirm. Close with the caveat that first-seen dates are not launch dates and the
   index covers websites with their own domain.

CLI equivalent:

```bash
npx -y novum-search --similar linear.app --json --limit 20
npx -y novum-search "issue tracking for small software teams" --discovered 90d --json
```
