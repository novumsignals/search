# novum-search (Python)

Python client for [Novum Search](https://novumsearch.com), the search engine for the newest websites on the internet.
Works without an account; a free [API key](https://github.com/novumsignals/search/blob/main/docs/authentication.md#api-keys)
gives you your own limits.

```bash
pip install novum-search
```

```python
from novum_search import Novum

client = Novum()
results = client.search("new robotics companies")

for r in results:
    print(r.domain, r.discovered_at.date(), r.summary)
```

## API key

```bash
export NOVUM_SEARCH_API_KEY=nsk_...   # from https://novumsearch.com/search/account
```

`Novum()` and `AsyncNovum()` read the variable and send the key as `Authorization: Bearer`. Or pass it:
`Novum(api_key="nsk_...")`; `api_key=""` stays anonymous even when the variable is set. `client.authenticated` tells
whether a key is sent; the key never appears in `repr(client)`.

Without a key, limits count per IP address (a few searches a day). When websites discovered in the last 30 days are
left out, `res.hidden` says how many (`count`, `newer_than_days`, `upgrade_url`, `message`); a left-out
website from `client.website()` has `locked=True` and only `domain`, `name`, `discovered_at`.

## Search

```python
client.search("AI coding tools")  # by meaning, 10 results per page
client.search("vegan bakery in Vienna")  # a place in the text narrows the results
client.search("robotics", discovered_within="7d", country="de")  # filters (see below)
client.search(discovered_within="1d", technologies=["Shopify"])  # no text: newest matching websites first
client.search("AI coding tools", offset=10)  # next page (res.next_offset)

for r in client.search_all("climate tech", max_results=50):  # pages for you (max 100 per query)
    ...
```

| Filter | Values |
|---|---|
| `discovered_within` | `"1d"`, `"7d"`, `"30d"`, `"90d"` (first seen by Novum Search) |
| `registered_within` | `"7d"`, `"30d"`, `"90d"`, `"1y"`, or `"1y+"` for older domains |
| `country` / `city` | ISO code `"de"` / English city name `"Vienna"` (one of them) |
| `technologies`, `exclude_technologies` | exact names: `"Shopify"`, `"Next.js"` (`client.filter_values("tech", "next")`) |
| `has_pages`, `exclude_pages` | internal paths: `"pricing"`, `"careers"`, `"blog/*"` |
| `links_to` | root domains the site links to: `"shopify.com"` |
| `anywhere` | `True`: ignore a place named in the text |

## Similar websites and details

```python
similar = client.similar("linear.app")  # competitors and look-alikes
site = client.website("aicodingtools.dev")  # summary, category, niche, technologies, dates...
```

## Results

`SearchResponse`: `results`, `next_offset` (None = last page), `total` (`value`, `exact`), `location`, `similar`,
`filters`, `hidden` (None when nothing was left out), `raw`. `SearchResult`: `domain`, `url`, `name`, `summary`, `discovered_at`, `registered_at`, `similarity`.

`discovered_at` is when Novum Search first saw the website, `registered_at` the domain's registration date. Neither
is a confirmed launch date.

## Async

```python
from novum_search import AsyncNovum

async with AsyncNovum() as client:
    res = await client.search("new developer tools", discovered_within="30d")
```

## Errors, limits, configuration

| Exception | When |
|---|---|
| `BadRequestError` | 400: invalid request (query under 3 characters, bad filter value) |
| `AuthenticationError` | 401: the API key is missing, revoked or mistyped (never retried, never falls back to anonymous) |
| `QuotaExceededError` | 402: the account's monthly limit is reached; `.quota` (`used`, `limit`, `remaining`, `resets_at`) |
| `NotFoundError` | 404: website not in the index |
| `RateLimitError` | 429: too many requests; `.retry_after` in seconds |
| `ServerError` | 5xx |
| `APIConnectionError`, `APITimeoutError` | network problems |

All inherit from `NovumError`. Rate limits and server errors are retried automatically (`max_retries=2`, waits
up to `max_retry_wait=60` s). Limits:
[docs/authentication.md](https://github.com/novumsignals/search/blob/main/docs/authentication.md).

```python
Novum(api_key="nsk_...", timeout=30, max_retries=2, base_url="https://novumsearch.com", user_agent="my-app/1.0")
```

`NOVUM_SEARCH_BASE_URL` overrides the base URL. Python 3.9+, one dependency (`httpx`).

MIT licensed. The Novum Search service itself is proprietary; see the
[main repository](https://github.com/novumsignals/search).
