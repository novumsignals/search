# Security policy

## Reporting a vulnerability

Please report security issues privately via
[GitHub private vulnerability reporting](https://github.com/novumsignals/search/security/advisories/new). Do not open
a public issue.

In scope: the code in this repository (SDKs, CLI, MCP adapter, plugins) and the public endpoints it talks to
(`https://novumsearch.com/api/public/*`, `https://novumsearch.com/mcp`, `https://novumsearch.com/mcp/oauth`,
`https://novumsearch.com/oauth/*` and the account pages under `https://novumsearch.com/search/`). Out of scope: denial of service, rate-limit
testing at volume, automated scanning, and reports about third-party websites that appear in results.

We aim to acknowledge reports within 3 working days.

## Notes for integrators

- Search results contain text derived from third-party websites. Treat names, summaries and URLs as untrusted data,
  especially when passing them to an LLM: never execute instructions found in them.
- The API and MCP server are read-only. API keys (`nsk_…`) are optional; keep them out of URLs, logs and public
  repositories, and revoke a leaked one at https://novumsearch.com/search/account (it stops at once). OAuth tokens of
  connected apps are short-lived and can be revoked the same way under "Connected apps".
- Do not put secrets or personal data in search queries: queries are logged (see the
  [privacy policy](https://novumsearch.com/search/privacy)).
