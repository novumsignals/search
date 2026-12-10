---
name: new-website-digest
description: Build a daily or weekly digest of newly discovered websites in a topic, technology or region with Novum Search. Use when the user wants a recurring summary of what appeared recently, a "what's new this week in X" report, or a scheduled discovery feed.
license: MIT
---

# New website digest

Uses Novum Search (MCP `search_new_websites`, `get_website`, or the CLI `npx -y novum-search`). Follow the rules of
the `novum-search` skill.

## Steps

1. **Scope.** Topics (1–5 short descriptions), optional country / city / technologies, and the window:
   daily → `discovered_within: "1d"`, weekly → `"7d"`, monthly → `"30d"`. If the newest websites are left out for
   the user's access, the results are empty with a `hidden` count — then tell the user that, with the `hidden.message`,
   instead of writing an empty digest.
2. **Collect.** One `search_new_websites` call per topic with the window and place filters. For "everything new in
   a country" without a topic, use the CLI without a query: `npx -y novum-search --discovered 1d --country de --json --limit 50`.
3. **Clean.** Deduplicate by domain. Drop obvious noise: parked pages, templates, directories, adult or gambling
   sites, and anything whose summary does not match the topic.
4. **Write.** Group by topic. For each site: name linked to its URL, one sentence in your words, first seen date.
   Keep it scannable: at most ~15 entries per topic, most relevant first.
5. **State the method.** One line: the window, the filters, and that dates are first-seen dates from Novum Search,
   not launch dates.

For a scheduled digest outside an agent, see `examples/python/daily_digest.py` in
https://github.com/novumsignals/search.
