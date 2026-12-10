# Authentication and limits

Searching works without an account. A free API key gives your code and agents their own limits, and ChatGPT and
Claude connect with your account.

| | How | Limits | For |
|---|---|---|---|
| **No key** | Nothing to set up | Per IP address, a few searches a day | Trying it out, the website |
| **API key** | `Authorization: Bearer nsk_…` | Per account | Your code, SDK calls, agents, CI |
| **Connected app** | OAuth sign-in to `https://novumsearch.com/mcp/oauth` | Per account | ChatGPT, Claude, the plugins in this repo |

Your account page: **[novumsearch.com/search/account](https://novumsearch.com/search/account)** (sign in with Google or a
one-time email link, no password). There you see your limits and usage, create and revoke API keys and disconnect
apps.

### Newest websites

Depending on your access, websites Novum Search discovered in the **last 30 days** can be left out of an answer. The
search itself is the same: everything is ranked first, then the newer websites are dropped, so you get the best older
matches. The response says how many were left out:

```json
"hidden": {
  "count": 12,
  "newer_than_days": 30,
  "upgrade_url": "https://novumsearch.com/...",
  "message": "12 websites discovered in the last 30 days are hidden. ..."
}
```

`hidden` is `null` when nothing was left out. A website detail of a left-out website answers with `locked: true` and
only its name and date.

### Monthly usage

Calls made with an API key or a connected app also count towards a monthly limit of the account:

| Call | Counts |
|---|---|
| A results page (`/search`, `/search-advanced`, `search_new_websites`) | 1 |
| A similar-websites search (`q` = a domain, `find_similar_websites`) | 1, or 4 when we had to read a website we had not analysed yet |
| A website detail (`/search-detail`, `get_website`) | 0.2 |
| Filter values (`/search-facet`) | 0 |

A call that fails is not counted. Searching on the website never counts. Responses to counted calls carry:

```
X-Quota-Limit: 5000
X-Quota-Remaining: 4211
X-Quota-Reset: 2027-01-09T10:12:00+00:00
```

When the monthly limit is reached, the API answers `402` with `"code": "quota_exceeded"`, the `quota`
(`used`, `limit`, `remaining`, `resets_at`) and a message. Over MCP it is a tool error with the same message.

## Without a key

Call the [REST API](api.md) or the MCP server at `https://novumsearch.com/mcp` without any header. Limits are counted
per client IP address (a few searches and MCP calls a day) and the newest websites can be left out. The SDKs, the CLI and
the local MCP adapter work this way out of the box, as long as `NOVUM_SEARCH_API_KEY` is not set.

## API keys

1. Sign in at [novumsearch.com/search/account](https://novumsearch.com/search/account).
2. Under **API keys**, name the key (for example "laptop" or "CI") and create it. Copy it right away: it is shown once
   and stored only as a fingerprint. You can have up to 10 active keys.
3. Send it in the `Authorization` header. Everything else stays the same: same endpoints, parameters and responses.

```bash
export NOVUM_SEARCH_API_KEY=nsk_...

curl -H "Authorization: Bearer $NOVUM_SEARCH_API_KEY" \
  "https://novumsearch.com/api/public/search?q=ai+coding+tools"
```

Clients that cannot set `Authorization` may send `X-API-Key: nsk_…` instead. Never put a key in a URL.

With MCP clients that support headers (Claude Code, Codex, Cursor, VS Code), use `https://novumsearch.com/mcp` with
the header; setup for each client is in [mcp.md](mcp.md#with-an-api-key).

All keys and connected apps of one account share its limits. A key you revoke stops working
at once. A missing, revoked or mistyped key answers `401` with `WWW-Authenticate: Bearer error="invalid_token"`; it
never falls back to anonymous use silently.

### In the SDKs, the CLI and the local MCP adapter

All of them read `NOVUM_SEARCH_API_KEY` from the environment and send it as `Authorization: Bearer`. To pass a key in
code instead:

```python
from novum_search import Novum

client = Novum(api_key="nsk_...")      # api_key="" = anonymous even when the variable is set
```

```ts
import { Novum } from "novum-search";

const client = new Novum({ apiKey: process.env.MY_KEY }); // apiKey: "" = anonymous
```

```bash
novum-search "new AI coding tools" --api-key nsk_...   # or --no-api-key; prefer the variable (shell history)
```

For the local MCP adapter, set the variable in the client's server config:
`{"command": "npx", "args": ["-y", "novum-search-mcp"], "env": {"NOVUM_SEARCH_API_KEY": "nsk_..."}}`.

A rejected key raises `AuthenticationError` (CLI exit code `6`), a reached monthly limit `QuotaExceededError` with
`.quota` (CLI exit code `7`); neither is retried. Responses carry what was left out: `response.hidden` (`count`, `newer_than_days` / `newerThanDays`, `upgrade_url`, `message`) on searches and
`website.locked` on details. Keep keys in server-side code only: never ship one in a browser bundle or a mobile app.

## Connected apps (OAuth)

ChatGPT, Claude and other apps that support MCP authorization connect with your account instead of a key. Add the
server URL **`https://novumsearch.com/mcp/oauth`**; the app opens Novum Search in your browser, you sign in and press
**Allow**, and you are back in the app. Step-by-step setup: [mcp.md](mcp.md#chatgpt-and-claude-sign-in).

- The app can only search (scope `search`, read-only) and uses your account's limits. It never sees your email,
  your API keys or your other apps.
- Disconnect it on your account page under **Connected apps**; its access stops at once.
- Why a separate URL: `/mcp/oauth` always asks for authorization, which is what makes ChatGPT and Claude start the
  sign-in. `/mcp` stays open for use without a key and with API keys. Both serve the same tools.

### For client developers

Novum Search implements the [MCP authorization specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization):

| | |
|---|---|
| Protected resource metadata (RFC 9728) | `https://novumsearch.com/.well-known/oauth-protected-resource/mcp/oauth` (and `/mcp`) |
| Authorization server metadata (RFC 8414) | `https://novumsearch.com/.well-known/oauth-authorization-server` |
| Authorization endpoint | `https://novumsearch.com/oauth/authorize` |
| Token endpoint | `https://novumsearch.com/oauth/token` |
| Revocation (RFC 7009) | `https://novumsearch.com/oauth/revoke` |
| Client registration | Client ID metadata documents (an HTTPS `client_id`), or dynamic registration (RFC 7591) at `https://novumsearch.com/oauth/register` |
| Grants | `authorization_code` with PKCE (`S256` only), `refresh_token` |
| Scope | `search` |
| Resource indicators (RFC 8707) | `https://novumsearch.com/mcp/oauth` or `https://novumsearch.com/mcp`; a token issued for one is refused by the other |
| Redirect URIs | HTTPS, `http://localhost` / `127.0.0.1` (any port), or an app scheme such as `cursor://` |

Without a token, `POST /mcp/oauth` answers `401` with
`WWW-Authenticate: Bearer resource_metadata="https://novumsearch.com/.well-known/oauth-protected-resource/mcp/oauth", scope="search"`.

Access tokens (`nsa_…`) last one hour. Refresh tokens (`nsr_…`) last 90 days and rotate on every use; using one twice
disconnects the app, as a leak protection. Tokens are opaque; validate nothing on the client side, just send them.

## Rate limits

Calls are also limited per minute, hour and UTC day, separately for searches, website details, filter values and MCP
tool calls. Without a key the limits count per IP address; with a key or a connected app, per account. Your current
limits and today's usage are on your account page. On top of these, a short burst limit protects the edge. The
limits can change. Each search returns at most 10 results and each query at most 100.

When you go over a limit the API answers `429 Too Many Requests` with a `Retry-After` header (seconds) and a JSON
body:

```json
{"error": "Too many searches from your network. Please wait a moment and try again.", "retry_after": 42}
```

A `429` can also mean the service is busy (no `Retry-After`). The SDKs retry `429` and `5xx` responses twice with
backoff, as long as the wait is under `max_retry_wait` / `maxRetryWait` (60 s by default). Longer waits raise
`RateLimitError` immediately with `.retry_after` / `.retryAfter`. Over MCP, a limit is a tool error that names the
wait in seconds.

Without a key, hosted AI products call from shared addresses, so their users share one budget. Connect them
with your account (`/mcp/oauth`) or run the [local MCP adapter](../packages/mcp) so calls come from your own address.

Need higher limits? Write to us through the contact on
[novumsearch.com/search/mcp](https://novumsearch.com/search/mcp#support) and tell us what you are building.

## Terms

Use of the service is subject to the [terms](https://novumsearch.com/search/terms) and the
[privacy policy](https://novumsearch.com/search/privacy). Queries are logged to run and improve the service (see the
privacy policy); do not put personal or confidential data in queries. Keep your API keys secret: calls made with your
key count as yours. The SDKs, CLI and MCP adapter send a key only over `https://` (or `http://localhost`); with any
other base URL they refuse to start instead of sending it in clear text.
