# Novum Search plugin for ChatGPT and Codex

Search the newest websites on the internet from ChatGPT or Codex: newly launched products, startups, businesses and
developer tools, by meaning, with discovery-window, country, city and technology filters.

## Codex

```bash
codex plugin marketplace add novumsignals/search
```

Then open `/plugins` in Codex, install **Novum Search**, and start a new session. Or connect only the MCP server:

```bash
codex mcp add novum-search --url https://novumsearch.com/mcp
```

## ChatGPT

After directory approval: search for **Novum Search** in the ChatGPT apps directory. Until then, developer mode can
connect `https://novumsearch.com/mcp/oauth` with authentication **OAuth**. On Connect you sign in to Novum Search
(Google or an email link; a free account is created on first sign-in) and press **Allow**. Disconnect any time at
[novumsearch.com/search/account](https://novumsearch.com/search/account#apps).

## Contents

| Path | |
|---|---|
| `.codex-plugin/plugin.json` | Manifest + listing metadata + review test cases |
| `.mcp.json` | Hosted MCP server `/mcp/oauth`, `auth.type: oauth` |
| `skills/` | `get-started` (onboarding), `novum-search`, `find-emerging-competitors`, `new-website-digest` |
| `assets/` | Logo and composer icon (512×512 PNG) |
