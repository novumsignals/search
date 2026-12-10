# API reference

Base URL: `https://novumsearch.com` · All endpoints are `GET` and return JSON. No key is needed to try it; an
[API key](authentication.md#api-keys) gives you your own [limits](authentication.md#rate-limits):

```bash
curl -H "Authorization: Bearer $NOVUM_SEARCH_API_KEY" "https://novumsearch.com/api/public/search?q=ai+coding+tools"
```

Machine-readable description: [`openapi/openapi.yaml`](../openapi/openapi.yaml).

| Endpoint | Purpose |
|---|---|
| [`/api/public/search`](#search) | Search by meaning; a domain as `q` finds similar websites |
| [`/api/public/search-advanced`](#search-with-filters) | Search with filters, or list the newest matches |
| [`/api/public/search-detail`](#website-details) | What Novum Search knows about one website |
| [`/api/public/search-facet`](#filter-values) | Valid values for a filter |

## Search

```
GET /api/public/search?q=<text>&offset=0&limit=10[&anywhere=1]
```

| Parameter | |
|---|---|
| `q` | 3–200 characters. Plain language in any language, or a domain (`linear.app`) to find similar websites. |
| `offset` | Results to skip. Use `next_offset` from the previous page. |
| `limit` | 1–10 (default 10). More than 10 is rejected with `400`. |
| `anywhere` | `1` ignores a place named in `q`. |

A city or country in `q` ("dentist in Bratislava") restricts results to that place. The response says so in
`location`; if nothing is found there, `location.fallback` is `true` and the results come from everywhere.

```bash
curl -s "https://novumsearch.com/api/public/search?q=new+robotics+companies&limit=1"
```

```json
{
  "q": "new robotics companies",
  "results": [
    {
      "domain": "the-robotics-index.com",
      "name": "The Robotics Index",
      "summary": "A comprehensive index aggregating robotics companies by robot type, funding, and geography to help industry professionals discover players and partnerships.",
      "discovered_at": "2026-08-30T02:47:31.192000+00:00",
      "registered_at": "2026-05-04T03:45:25+00:00",
      "similarity": 0.626
    }
  ],
  "offset": 0,
  "location": null,
  "total": { "value": 5500, "exact": false },
  "similar": null,
  "next_offset": 1,
  "took_ms": 1237
}
```

| Field | |
|---|---|
| `results[].domain` | The website. Its URL is `https://` + domain. |
| `results[].name` | Company, brand or page title. |
| `results[].summary` | One-line automated summary. |
| `results[].discovered_at` | When Novum Search first saw the website (ISO 8601). Not a confirmed launch date. |
| `results[].registered_at` | Domain registration date (RDAP), or `null`. |
| `results[].similarity` | Cosine similarity of the website to the query. |
| `next_offset` | Offset of the next page; `null` on the last page. A query never goes past 100 results. |
| `total` | Number of matching websites; `exact: false` means an estimate. |
| `location` | Place detected in `q`: `{type: city or country, label, fallback}`. |
| `similar` | Set when `q` was a domain: `{domain, name, failed}`. `failed: true` means the website could not be read. |
| `hidden` | `{count, newer_than_days, upgrade_url, message}`: how many websites discovered in the last 30 days were left out ([newest websites](authentication.md#newest-websites)). `null` when nothing was left out. In the SDKs: `response.hidden`. |

## Search with filters

```
GET /api/public/search-advanced?q=<text>&disc=7d&loc=country:de&tech=Shopify&offset=0&limit=10
```

With `q`, results are ranked by similarity to the text within the filters. **Without `q`, every matching website
is listed, newest discovered first**, with an exact `total`. Use that for "what appeared yesterday in Germany".
A place in `q` is not detected here: use `loc`.

| Filter | Values |
|---|---|
| `disc` | First seen within `1d`, `7d`, `30d`, `90d` |
| `age` | Domain registered within `7d`, `30d`, `90d`, `1y`, or `1y+` for older |
| `loc` | `country:<ISO code>` (`country:de`) or `city:<English name>` (`city:Vienna`) |
| `tech`, `tech_x` | Uses / does not use a technology. Exact detected names: `Shopify`, `Next.js`, `WordPress` |
| `page`, `page_x` | Has / lacks an internal path: `pricing`, `careers`, `blog/*` |
| `link` | Links to a root domain: `shopify.com` |

Multi-value filters can be repeated (`tech=Shopify&tech=Klaviyo`) or comma-joined, up to 10 values each. The response
has the shape of `/api/public/search` plus `filters`: labels of what was applied (`"discovered in the last 7 days"`).

```bash
curl -s "https://novumsearch.com/api/public/search-advanced?q=robotics&disc=30d&loc=country:de&limit=3"
```

## Website details

```
GET /api/public/search-detail?domain=<domain>
```

Returns only fields that have a value: `domain`, `name`, `title`, `meta_description`, `summary`,
`products_or_services`, `target_customers`, `main_category`, `category`, `primary_niche`, `industry`, `segment`,
`business_type`, `types`, `tags`, `lang`, `geo_country`, `geo_state`, `geo_city`, `technologies` (and `cms`,
`ecommerce`, `analytics`, `cdn`, `hosting`, `js_frameworks`), `linked_accounts`, `internal_path_patterns`,
`external_link_urls`, `links` (notable links such as "Privacy policy", "Online booking"), `final_url`,
`screenshot_url`, `discovered_at`, `registered_at`, `analyzed_at`.

No contact details are returned. `404` means the website is not in the index or is hidden (parked, placeholder or
not a business site). A website discovered in the last 30 days that your access leaves out answers `200` with only
`domain`, `name`, `discovered_at`, `locked: true`, `upgrade_url` and `message`.

## Filter values

```
GET /api/public/search-facet?field=tech&q=next
```

```json
{"values": [{"value": "Next.js", "label": "Next.js", "count": 218167}, {"value": "NextAuth.js", "label": "NextAuth.js", "count": 2872}]}
```

`field` is `tech`, `loc` (returns `country:..` / `city:..` values), `page` or `link`. Pass `value` as the filter.

## Errors

| Status | Body | Meaning |
|---|---|---|
| `400` | `{"error": "Type at least 3 characters"}` | Invalid request: short `q`, `limit` above 10, bad filter |
| `401` | `{"error": "Invalid or revoked API key. ..."}` | The API key sent is unknown or revoked (no key: never `401`) |
| `402` | `{"error": "...", "code": "quota_exceeded", "quota": {...}}` | The account's monthly limit is reached ([monthly usage](authentication.md#monthly-usage)). The SDKs raise `QuotaExceededError` and do not retry it |
| `404` | `{"error": "Not found"}` | Website not in the index |
| `429` | `{"error": "...", "retry_after": 42}` + `Retry-After` | Rate limited, or the service is busy. The edge proxy may answer `429` with HTML |
| `5xx` | | Temporary problem; retry with backoff |

## Limits

See [authentication.md](authentication.md#rate-limits).

## CORS

The API sends no CORS headers: call it from a server, a script or an agent, not from browser JavaScript.
