from __future__ import annotations

import asyncio
import os
import random
import time
from typing import Any, AsyncIterator, Dict, Iterator, List, Mapping, Optional, Sequence, Tuple, Union, cast

import httpx

from ._errors import APIConnectionError, APITimeoutError, NovumError, RateLimitError, ServerError, error_for_status
from ._models import FilterValue, SearchResponse, SearchResult, Website
from ._version import __version__

DEFAULT_BASE_URL = "https://novumsearch.com"
DEFAULT_TIMEOUT = 30.0
DEFAULT_MAX_RETRIES = 2
MAX_RETRY_WAIT = 60.0
PAGE_SIZE = 10
"""The API returns at most 10 results per request."""
MAX_DEPTH = 100
"""The API returns at most 100 results per query (10 pages)."""

DISCOVERED_WITHIN = ("1d", "7d", "30d", "90d")
REGISTERED_WITHIN = ("7d", "30d", "90d", "1y", "1y+")
FILTER_FIELDS = ("tech", "loc", "page", "link")

Params = List[Tuple[str, str]]


def _list(value: Union[None, str, Sequence[str]]) -> List[str]:
    if value is None:
        return []
    if isinstance(value, str):
        return [value] if value.strip() else []
    return [str(v) for v in value if str(v).strip()]


def build_search_request(
    query: Optional[str],
    *,
    offset: int = 0,
    limit: int = PAGE_SIZE,
    discovered_within: Optional[str] = None,
    registered_within: Optional[str] = None,
    country: Optional[str] = None,
    city: Optional[str] = None,
    technologies: Union[None, str, Sequence[str]] = None,
    exclude_technologies: Union[None, str, Sequence[str]] = None,
    has_pages: Union[None, str, Sequence[str]] = None,
    exclude_pages: Union[None, str, Sequence[str]] = None,
    links_to: Union[None, str, Sequence[str]] = None,
    anywhere: bool = False,
) -> Tuple[str, Params]:
    """Map a search call to (path, query params). Plain text goes to /api/public/search; any filter to
    /api/public/search-advanced (which also lists the newest matches when there is no text)."""
    q = (query or "").strip()
    if not isinstance(offset, int) or offset < 0:
        raise ValueError("offset must be a non-negative integer")
    if not isinstance(limit, int) or not 1 <= limit <= PAGE_SIZE:
        raise ValueError(f"limit must be between 1 and {PAGE_SIZE}")
    if discovered_within is not None and discovered_within not in DISCOVERED_WITHIN:
        raise ValueError(f"discovered_within must be one of {DISCOVERED_WITHIN}")
    if registered_within is not None and registered_within not in REGISTERED_WITHIN:
        raise ValueError(f"registered_within must be one of {REGISTERED_WITHIN}")
    if country is not None and (len(country.strip()) != 2 or not country.strip().isalpha()):
        raise ValueError("country must be a 2-letter ISO 3166-1 code, e.g. 'de'")
    if country and city:
        raise ValueError("pass either country or city, not both")

    filters: Params = []
    if discovered_within:
        filters.append(("disc", discovered_within))
    if registered_within:
        filters.append(("age", registered_within))
    if city:
        filters.append(("loc", f"city:{city.strip()}"))
    elif country:
        filters.append(("loc", f"country:{country.strip().lower()}"))
    for key, values in (
        ("tech", technologies),
        ("tech_x", exclude_technologies),
        ("page", has_pages),
        ("page_x", exclude_pages),
        ("link", links_to),
    ):
        filters.extend((key, v) for v in _list(values))

    page: Params = [("offset", str(offset)), ("limit", str(limit))]
    if filters:
        if q and len(q) < 3:
            raise ValueError("query must have at least 3 characters")
        return "/api/public/search-advanced", ([("q", q)] if q else []) + filters + page
    if len(q) < 3:
        raise ValueError("query must have at least 3 characters (or pass at least one filter)")
    return "/api/public/search", [("q", q)] + ([("anywhere", "1")] if anywhere else []) + page


def _retry_after(headers: Mapping[str, str], body: Any) -> Optional[float]:
    for value in (headers.get("retry-after"), body.get("retry_after") if isinstance(body, dict) else None):
        try:
            if value is not None:
                return max(0.0, float(str(value)))
        except (TypeError, ValueError):
            pass
    return None


def _parse(response: httpx.Response) -> Dict[str, Any]:
    try:
        body = response.json()
    except ValueError:
        body = None
    if response.status_code >= 400:
        if isinstance(body, dict) and body.get("error"):
            message = str(body["error"])
        elif response.status_code == 429:
            message = "Too many requests. Please wait a moment and try again."
        else:
            message = f"HTTP {response.status_code} from Novum Search"
        raise error_for_status(
            response.status_code,
            message,
            body if body is not None else response.text[:500],
            _retry_after(response.headers, body),
        )
    if not isinstance(body, dict):
        raise NovumError(f"Unexpected response from Novum Search (HTTP {response.status_code}, not JSON)")
    return body


def _backoff(attempt: int, error: Exception, max_wait: float) -> Optional[float]:
    """Seconds to wait before the next attempt, or None to give up."""
    if isinstance(error, RateLimitError):
        wait = error.retry_after if error.retry_after is not None else 2.0 * (attempt + 1)
        return wait if wait <= max_wait else None
    if isinstance(error, (ServerError, APIConnectionError)):
        return min(max_wait, 0.5 * (2.0**attempt)) + random.uniform(0, 0.25)
    return None


def _secure(base_url: str) -> bool:
    """True for https:// URLs and for http:// on the local machine."""
    url = httpx.URL(base_url)
    return url.scheme == "https" or (url.scheme == "http" and url.host in ("localhost", "127.0.0.1", "::1"))


class _Base:
    def __init__(
        self,
        *,
        base_url: Optional[str],
        timeout: float,
        max_retries: int,
        max_retry_wait: float,
        user_agent: Optional[str],
        api_key: Optional[str],
    ) -> None:
        self.base_url = (base_url or os.environ.get("NOVUM_SEARCH_BASE_URL") or DEFAULT_BASE_URL).rstrip("/")
        self.timeout = timeout
        self.max_retries = max(0, int(max_retries))
        self.max_retry_wait = max_retry_wait
        ua = f"novum-search-python/{__version__}"
        self._headers = {"Accept": "application/json", "User-Agent": f"{user_agent} {ua}" if user_agent else ua}
        key = (api_key if api_key is not None else os.environ.get("NOVUM_SEARCH_API_KEY") or "").strip()
        if key:
            if not _secure(self.base_url):
                raise NovumError(
                    f"Refusing to send the API key over an unencrypted connection ({self.base_url}): use an https:// "
                    "base URL (http:// is allowed only for localhost)"
                )
            self._headers["Authorization"] = f"Bearer {key}"

    @property
    def authenticated(self) -> bool:
        """True when the client sends an API key."""
        return "Authorization" in self._headers

    def __repr__(self) -> str:  # never show the key
        return f"{type(self).__name__}(base_url={self.base_url!r}, authenticated={self.authenticated})"


class Novum(_Base):
    """Client of the Novum Search API.

    Works without an account (limits per IP address, newest websites hidden). With an API key from
    https://novumsearch.com/search/account (``api_key=`` or the ``NOVUM_SEARCH_API_KEY`` environment variable) calls
    use your own limits.

    >>> from novum_search import Novum
    >>> client = Novum()
    >>> for r in client.search("new robotics companies"):
    ...     print(r.domain, r.discovered_at, r.summary)
    """

    def __init__(
        self,
        *,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        timeout: float = DEFAULT_TIMEOUT,
        max_retries: int = DEFAULT_MAX_RETRIES,
        max_retry_wait: float = MAX_RETRY_WAIT,
        user_agent: Optional[str] = None,
        http_client: Optional[httpx.Client] = None,
    ) -> None:
        super().__init__(
            base_url=base_url,
            timeout=timeout,
            max_retries=max_retries,
            max_retry_wait=max_retry_wait,
            user_agent=user_agent,
            api_key=api_key,
        )
        self._own_client = http_client is None
        self._http = http_client or httpx.Client(timeout=timeout)

    def close(self) -> None:
        if self._own_client:
            self._http.close()

    def __enter__(self) -> Novum:
        return self

    def __exit__(self, *exc: Any) -> None:
        self.close()

    def _get(self, path: str, params: Params) -> Dict[str, Any]:
        attempt = 0
        while True:
            try:
                try:
                    response = self._http.get(
                        self.base_url + path,
                        params=httpx.QueryParams(cast(Any, params)),
                        headers=self._headers,
                        timeout=self.timeout,
                    )
                except httpx.TimeoutException as e:
                    raise APITimeoutError(f"Request to Novum Search timed out after {self.timeout}s") from e
                except httpx.HTTPError as e:
                    raise APIConnectionError(f"Could not reach Novum Search: {e}") from e
                return _parse(response)
            except NovumError as error:
                wait = _backoff(attempt, error, self.max_retry_wait) if attempt < self.max_retries else None
                if wait is None:
                    raise
                time.sleep(wait)
                attempt += 1

    def search(
        self,
        query: Optional[str] = None,
        *,
        offset: int = 0,
        limit: int = PAGE_SIZE,
        discovered_within: Optional[str] = None,
        registered_within: Optional[str] = None,
        country: Optional[str] = None,
        city: Optional[str] = None,
        technologies: Union[None, str, Sequence[str]] = None,
        exclude_technologies: Union[None, str, Sequence[str]] = None,
        has_pages: Union[None, str, Sequence[str]] = None,
        exclude_pages: Union[None, str, Sequence[str]] = None,
        links_to: Union[None, str, Sequence[str]] = None,
        anywhere: bool = False,
    ) -> SearchResponse:
        """Search newly discovered websites by meaning. One page (at most 10 results).

        query: what to find, in plain language. A domain ("linear.app") finds websites similar to it.
            May be omitted when a filter is given: then the newest matching websites are listed.
        discovered_within: "1d" | "7d" | "30d" | "90d" — first seen by Novum Search within this window.
        registered_within: "7d" | "30d" | "90d" | "1y" (domain registered within), or "1y+" (older).
        country: ISO 3166-1 alpha-2 code ("de"). city: English city name ("Vienna").
        technologies / exclude_technologies: exact detected names ("Shopify", "Next.js"); see filter_values("tech").
        has_pages / exclude_pages: internal paths such as "pricing", "careers", "blog/*".
        links_to: root domains the website links to ("shopify.com").
        anywhere: ignore a place named in the query (plain-text search only).
        """
        path, params = build_search_request(
            query,
            offset=offset,
            limit=limit,
            discovered_within=discovered_within,
            registered_within=registered_within,
            country=country,
            city=city,
            technologies=technologies,
            exclude_technologies=exclude_technologies,
            has_pages=has_pages,
            exclude_pages=exclude_pages,
            links_to=links_to,
            anywhere=anywhere,
        )
        return SearchResponse.from_dict(self._get(path, params))

    def search_all(
        self, query: Optional[str] = None, *, max_results: int = 30, **filters: Any
    ) -> Iterator[SearchResult]:
        """Iterate over results across pages (each page is one request; the API stops at 100 results)."""
        if max_results < 1:
            return
        offset, seen = 0, 0
        while True:
            page = self.search(query, offset=offset, limit=min(PAGE_SIZE, max_results - seen), **filters)
            for result in page.results:
                yield result
                seen += 1
                if seen >= max_results:
                    return
            if page.next_offset is None or not page.results:
                return
            offset = page.next_offset

    def similar(self, domain: str, *, offset: int = 0, limit: int = PAGE_SIZE) -> SearchResponse:
        """Websites similar to a domain (competitors, alternatives). ``response.similar.failed`` is True when the
        website could not be read."""
        domain = (domain or "").strip()
        if "." not in domain:
            raise ValueError("domain must look like 'example.com'")
        return self.search(domain, offset=offset, limit=limit)

    def website(self, domain: str) -> Website:
        """What Novum Search knows about one website. Raises NotFoundError when it is not in the index."""
        domain = (domain or "").strip().lower()
        if not domain:
            raise ValueError("domain is required")
        return Website.from_dict(self._get("/api/public/search-detail", [("domain", domain)]))

    def filter_values(self, field: str, prefix: str) -> List[FilterValue]:
        """Valid values for a filter, by prefix: field "tech" (technologies), "loc" (places: "country:de",
        "city:Vienna"), "page" (internal paths) or "link" (linked domains)."""
        if field not in FILTER_FIELDS:
            raise ValueError(f"field must be one of {FILTER_FIELDS}")
        body = self._get("/api/public/search-facet", [("field", field), ("q", prefix or "")])
        return [FilterValue.from_dict(v) for v in body.get("values") or []]


class AsyncNovum(_Base):
    """Async client of the Novum Search API (same methods as :class:`Novum`, awaitable)."""

    def __init__(
        self,
        *,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        timeout: float = DEFAULT_TIMEOUT,
        max_retries: int = DEFAULT_MAX_RETRIES,
        max_retry_wait: float = MAX_RETRY_WAIT,
        user_agent: Optional[str] = None,
        http_client: Optional[httpx.AsyncClient] = None,
    ) -> None:
        super().__init__(
            base_url=base_url,
            timeout=timeout,
            max_retries=max_retries,
            max_retry_wait=max_retry_wait,
            user_agent=user_agent,
            api_key=api_key,
        )
        self._own_client = http_client is None
        self._http = http_client or httpx.AsyncClient(timeout=timeout)

    async def aclose(self) -> None:
        if self._own_client:
            await self._http.aclose()

    async def __aenter__(self) -> AsyncNovum:
        return self

    async def __aexit__(self, *exc: Any) -> None:
        await self.aclose()

    async def _get(self, path: str, params: Params) -> Dict[str, Any]:
        attempt = 0
        while True:
            try:
                try:
                    response = await self._http.get(
                        self.base_url + path,
                        params=httpx.QueryParams(cast(Any, params)),
                        headers=self._headers,
                        timeout=self.timeout,
                    )
                except httpx.TimeoutException as e:
                    raise APITimeoutError(f"Request to Novum Search timed out after {self.timeout}s") from e
                except httpx.HTTPError as e:
                    raise APIConnectionError(f"Could not reach Novum Search: {e}") from e
                return _parse(response)
            except NovumError as error:
                wait = _backoff(attempt, error, self.max_retry_wait) if attempt < self.max_retries else None
                if wait is None:
                    raise
                await asyncio.sleep(wait)
                attempt += 1

    async def search(
        self, query: Optional[str] = None, *, offset: int = 0, limit: int = PAGE_SIZE, **filters: Any
    ) -> SearchResponse:
        """See :meth:`Novum.search`."""
        path, params = build_search_request(query, offset=offset, limit=limit, **filters)
        return SearchResponse.from_dict(await self._get(path, params))

    async def search_all(
        self, query: Optional[str] = None, *, max_results: int = 30, **filters: Any
    ) -> AsyncIterator[SearchResult]:
        """See :meth:`Novum.search_all`."""
        if max_results < 1:
            return
        offset, seen = 0, 0
        while True:
            page = await self.search(query, offset=offset, limit=min(PAGE_SIZE, max_results - seen), **filters)
            for result in page.results:
                yield result
                seen += 1
                if seen >= max_results:
                    return
            if page.next_offset is None or not page.results:
                return
            offset = page.next_offset

    async def similar(self, domain: str, *, offset: int = 0, limit: int = PAGE_SIZE) -> SearchResponse:
        """See :meth:`Novum.similar`."""
        domain = (domain or "").strip()
        if "." not in domain:
            raise ValueError("domain must look like 'example.com'")
        return await self.search(domain, offset=offset, limit=limit)

    async def website(self, domain: str) -> Website:
        """See :meth:`Novum.website`."""
        domain = (domain or "").strip().lower()
        if not domain:
            raise ValueError("domain is required")
        return Website.from_dict(await self._get("/api/public/search-detail", [("domain", domain)]))

    async def filter_values(self, field: str, prefix: str) -> List[FilterValue]:
        """See :meth:`Novum.filter_values`."""
        if field not in FILTER_FIELDS:
            raise ValueError(f"field must be one of {FILTER_FIELDS}")
        body = await self._get("/api/public/search-facet", [("field", field), ("q", prefix or "")])
        return [FilterValue.from_dict(v) for v in body.get("values") or []]
