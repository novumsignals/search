---
name: get-started
description: First steps with Novum Search after installing the plugin. Use right after installation or when the user asks what Novum Search can do or how to use it.
---

# Get started with Novum Search

Novum Search finds websites shortly after they appear on the internet and lets you search them by meaning. The app is
connected with the user's Novum Search account (they signed in when connecting); searches use that account's limits,
shown at https://novumsearch.com/search/account. Websites discovered in the last 30 days can be left out for some
accounts; results then say how many (`hidden`).

1. Tell the user in two sentences what it does: finds newly discovered websites (products, startups, businesses,
   developer tools) by description, with optional filters for discovery window, country, city and technologies.
2. Run one example with `search_new_websites`: ask what topic they care about; if they have none, use
   `query: "browser-based developer tools", discovered_within: "30d"`.
3. Show 3–5 results as name, URL and first-seen date, and explain the dates in one line: first seen by Novum Search,
   not a confirmed launch date.
4. Suggest next steps: narrow by country or city, find competitors of a domain (`find_similar_websites`), or a
   weekly digest of a topic.
