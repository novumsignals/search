# novum-search (TypeScript + CLI)

TypeScript client and command-line tool for [Novum Search](https://novumsearch.com), the search engine for the
newest websites on the internet. Works without an account; set `NOVUM_SEARCH_API_KEY` for your own limits. No
dependencies, Node 20+ (ESM and CommonJS).

## CLI

```bash
npx novum-search "AI infrastructure"
npx novum-search "quantum computing" --json
npx novum-search "new developer tools" --limit 10 --discovered 30d
npx novum-search --discovered 1d --country de --csv > today.csv     # no query: newest first
npx novum-search --similar linear.app                               # competitors and look-alikes
npx novum-search --website aicodingtools.dev                        # details of one website
npx novum-search --values tech next                                 # valid technology names
```

| Option | |
|---|---|
| `--json`, `--jsonl`, `--md`, `--csv` | Output format (default: readable text; colours only on a terminal, `NO_COLOR` respected) |
| `-n, --limit <n>` | 1–100 results (default 10; each 10 is one request) |
| `--offset <n>` | Skip results |
| `--discovered 1d\|7d\|30d\|90d` | First seen by Novum Search within the window |
| `--registered 7d\|30d\|90d\|1y\|1y+` | Domain registration window (`1y+` = older) |
| `--country <cc>` / `--city <name>` | Place filter |
| `--tech <name>`, `--not-tech <name>` | Technologies (exact names, repeatable) |
| `--page <path>`, `--links-to <domain>` | Has an internal page / links to a domain (repeatable) |
| `--anywhere` | Ignore a place named in the query |
| `--api-key <key>`, `--no-api-key` | Use this key / ignore `NOVUM_SEARCH_API_KEY` (prefer the variable: shell history) |

Data goes to stdout, status lines to stderr. Exit codes: `0` results, `1` no results, `2` usage error, `3` API
error, `4` rate limited, `5` service unreachable, `6` API key rejected, `7` monthly limit reached.

## API key

```bash
export NOVUM_SEARCH_API_KEY=nsk_...   # from https://novumsearch.com/search/account
```

The CLI and `new Novum()` read the variable and send `Authorization: Bearer`; or pass `new Novum({ apiKey })`
(`apiKey: ""` = anonymous). `client.authenticated` tells whether a key is sent. Without a key, limits count per IP
address (a few searches a day). When websites discovered in the last 30 days are left out, `res.hidden` says how
many, a left-out website from `website()` has `locked: true`. The CLI prints a note on stderr. Keep keys out of
browser code.

## SDK

```bash
npm install novum-search
```

```ts
import { Novum } from "novum-search";

const client = new Novum();
const res = await client.search("new robotics companies", { country: "de", discoveredWithin: "90d" });

for (const r of res.results) console.log(r.domain, r.discoveredAt, r.summary);
```

| Method | |
|---|---|
| `search(query?, options?)` | One page (≤10). Options: `offset`, `limit`, `discoveredWithin`, `registeredWithin`, `country`, `city`, `technologies`, `excludeTechnologies`, `hasPages`, `excludePages`, `linksTo`, `anywhere`, `signal`. No query + a filter = newest matches first. |
| `searchAll(query?, { maxResults, ...filters })` | Async iterator over pages (≤100 per query) |
| `similar(domain)` | Websites similar to a domain |
| `website(domain)` | Details: summary, category, location, technologies, dates. Throws `NotFoundError` if not indexed |
| `filterValues(field, prefix)` | Valid values for `tech`, `loc`, `page`, `link` |

Each result: `domain`, `url`, `name`, `summary`, `discoveredAt` (first seen by Novum Search, **not** a launch date),
`registeredAt` (domain registration), `similarity`. The response also has `hidden` (null when nothing was left out).

### Errors and retries

`BadRequestError` (400), `AuthenticationError` (401, bad key), `QuotaExceededError` (402, monthly limit, `.quota`),
`NotFoundError` (404), `RateLimitError` (429, `.retryAfter` seconds), `ServerError` (5xx),
`APIConnectionError` / `APITimeoutError`; all extend `NovumError`. Rate limits, 5xx and network errors are retried
twice with backoff when the wait is under `maxRetryWait` (60 s); 401 and 402 are not.

```ts
new Novum({ apiKey: "nsk_...", timeout: 30_000, maxRetries: 2, maxRetryWait: 60_000, userAgent: "my-app/1.0", baseUrl: "https://novumsearch.com" });
```

Server-side only: the API sends no CORS headers. Limits: [docs/authentication.md](https://github.com/novumsignals/search/blob/main/docs/authentication.md#rate-limits).

MIT licensed. The Novum Search service itself is proprietary; see the [main repository](https://github.com/novumsignals/search).
