import httpx
import pytest

from novum_search import (
    APIConnectionError,
    AsyncNovum,
    AuthenticationError,
    BadRequestError,
    NotFoundError,
    Novum,
    NovumError,
    QuotaExceededError,
    RateLimitError,
    ServerError,
    __version__,
)
from novum_search._client import build_search_request

from .conftest import Recorder, ok, status


def client(rec: Recorder, **kw) -> Novum:
    return Novum(http_client=httpx.Client(transport=httpx.MockTransport(rec)), max_retry_wait=0.01, **kw)


def test_plain_search_parses_results(search_body):
    rec = Recorder([ok(search_body)])
    res = client(rec).search("new robotics companies")
    req = rec.requests[0]
    assert req.url.path == "/api/public/search"
    assert req.url.params["q"] == "new robotics companies"
    assert req.url.params["limit"] == "10"
    assert req.headers["user-agent"] == f"novum-search-python/{__version__}"
    assert len(res) == 2 and res.has_more and res.next_offset == 2
    first = res.results[0]
    assert first.domain == "orbita-robotics.de" and first.url == "https://orbita-robotics.de"
    assert first.discovered_at.year == 2026 and first.discovered_at.tzinfo is not None
    assert res.results[1].discovered_at is not None  # 3 fractional digits parse on 3.9 too
    assert res.total.value == 5500 and res.total.exact is False


def test_filters_use_advanced_endpoint(search_body):
    rec = Recorder([ok({**search_body, "filters": ["discovered in the last 7 days", "in Germany"]})])
    res = client(rec).search("robotics", discovered_within="7d", country="DE", technologies=["Next.js", "Stripe"])
    req = rec.requests[0]
    assert req.url.path == "/api/public/search-advanced"
    assert req.url.params.get_list("tech") == ["Next.js", "Stripe"]
    assert req.url.params["disc"] == "7d" and req.url.params["loc"] == "country:de"
    assert res.filters == ["discovered in the last 7 days", "in Germany"]


def test_browse_without_query():
    path, params = build_search_request(None, discovered_within="1d", city="Vienna")
    assert path == "/api/public/search-advanced"
    assert ("q", "") not in params and ("loc", "city:Vienna") in params


@pytest.mark.parametrize(
    "kwargs",
    [
        {"query": "ab"},
        {"query": "robots", "limit": 11},
        {"query": "robots", "discovered_within": "2d"},
        {"query": "robots", "country": "Germany"},
        {"query": None},
        {"query": "robots", "offset": -1},
        {"query": "robots", "country": "de", "city": "Berlin"},
    ],
)
def test_invalid_arguments_raise_before_request(kwargs):
    with pytest.raises(ValueError):
        build_search_request(**kwargs)


def test_search_all_pages_until_max(search_body):
    page2 = {
        **search_body,
        "offset": 2,
        "next_offset": None,
        "results": [{**search_body["results"][0], "domain": "third.com"}],
    }
    rec = Recorder([ok(search_body), ok(page2)])
    domains = [r.domain for r in client(rec).search_all("robots", max_results=50)]
    assert domains == ["orbita-robotics.de", "purerobotics.ai", "third.com"]
    assert rec.requests[1].url.params["offset"] == "2"


def test_search_all_stops_at_max_results(search_body):
    rec = Recorder([ok(search_body)])
    assert len(list(client(rec).search_all("robots", max_results=1))) == 1
    assert rec.requests[0].url.params["limit"] == "1"


def test_similar_and_website(search_body):
    rec = Recorder(
        [
            ok({**search_body, "similar": {"domain": "linear.app", "name": "Linear", "failed": False}}),
            ok(
                {
                    "domain": "linear.app",
                    "name": "Linear",
                    "summary": "x",
                    "technologies": ["Next.js"],
                    "geo_country": "United States",
                    "discovered_at": "2026-01-01T00:00:00Z",
                    "links": ["Terms"],
                }
            ),
        ]
    )
    c = client(rec)
    sim = c.similar("linear.app")
    assert sim.similar.domain == "linear.app" and sim.similar.failed is False
    site = c.website("Linear.app")
    assert rec.requests[1].url.params["domain"] == "linear.app"
    assert site.technologies == ["Next.js"] and site.country == "United States" and site.links == ["Terms"]
    assert site.discovered_at.tzinfo is not None


def test_filter_values():
    rec = Recorder([ok({"values": [{"value": "Next.js", "label": "Next.js", "count": 218167}]})])
    values = client(rec).filter_values("tech", "next")
    assert values[0].value == "Next.js" and values[0].count == 218167
    with pytest.raises(ValueError):
        client(rec).filter_values("nope", "x")


def test_errors_are_typed():
    assert_raises = [
        (status(400, {"error": "Type at least 3 characters"}), BadRequestError),
        (status(404, {"error": "Not found"}), NotFoundError),
    ]
    for handler, exc in assert_raises:
        with pytest.raises(exc) as info:
            client(Recorder([handler])).website("nope.example")
        assert info.value.status_code in (400, 404)


def test_rate_limit_is_retried_then_raised():
    rec = Recorder([status(429, {"error": "Too many searches", "retry_after": 0}, {"Retry-After": "0"})])
    with pytest.raises(RateLimitError) as info:
        client(rec, max_retries=2).search("robots")
    assert info.value.retry_after == 0 and len(rec.requests) == 3


def test_rate_limit_not_retried_when_wait_too_long(search_body):
    rec = Recorder([status(429, {"error": "Too many", "retry_after": 3600}, {"Retry-After": "3600"}), ok(search_body)])
    with pytest.raises(RateLimitError):
        client(rec).search("robots")
    assert len(rec.requests) == 1


def test_html_429_from_proxy():
    rec = Recorder([status(429, "<html>429 Too Many Requests</html>")])
    with pytest.raises(RateLimitError) as info:
        client(rec, max_retries=0).search("robots")
    assert "Too many requests" in info.value.message


def test_server_error_retried_then_succeeds(search_body):
    rec = Recorder([status(502, "<html>bad gateway</html>"), ok(search_body)])
    assert len(client(rec).search("robots")) == 2
    rec = Recorder([status(503, "down")])
    with pytest.raises(ServerError):
        client(rec, max_retries=1).search("robots")


def test_connection_error():
    def boom(request):
        raise httpx.ConnectError("refused")

    with pytest.raises(APIConnectionError):
        client(Recorder([boom]), max_retries=0).search("robots")


def test_base_url_from_env(monkeypatch, search_body):
    monkeypatch.setenv("NOVUM_SEARCH_BASE_URL", "http://localhost:8080/")
    rec = Recorder([ok(search_body)])
    client(rec).search("robots")
    assert str(rec.requests[0].url).startswith("http://localhost:8080/api/public/search?")


async def test_async_client(search_body):
    rec = Recorder([ok(search_body)])
    async with AsyncNovum(http_client=httpx.AsyncClient(transport=httpx.MockTransport(rec))) as c:
        res = await c.search("robots", discovered_within="30d")
        assert res.results[0].domain == "orbita-robotics.de"
        domains = [r.domain async for r in c.search_all("robots", max_results=2)]
        assert domains == ["orbita-robotics.de", "purerobotics.ai"]
    assert rec.requests[0].url.path == "/api/public/search-advanced"


def test_no_key_sends_no_authorization(search_body):
    rec = Recorder([ok(search_body)])
    c = client(rec)
    c.search("robots")
    assert "authorization" not in rec.requests[0].headers and not c.authenticated


def test_api_key_argument_and_env(monkeypatch, search_body):
    rec = Recorder([ok(search_body)])
    c = client(rec, api_key="nsk_arg")
    c.search("robots")
    assert rec.requests[0].headers["authorization"] == "Bearer nsk_arg"
    assert "nsk_arg" not in repr(c)

    monkeypatch.setenv("NOVUM_SEARCH_API_KEY", "nsk_env")
    rec = Recorder([ok(search_body)])
    client(rec).search("robots")
    assert rec.requests[0].headers["authorization"] == "Bearer nsk_env"

    rec = Recorder([ok(search_body)])
    client(rec, api_key="").search("robots")  # explicit "" = anonymous even with the variable set
    assert "authorization" not in rec.requests[0].headers


def test_auth_and_quota_errors_are_not_retried():
    rec = Recorder([status(401, {"error": "Invalid API key"}, {"WWW-Authenticate": 'Bearer error="invalid_token"'})])
    with pytest.raises(AuthenticationError):
        client(rec, api_key="nsk_bad").search("robots")
    assert len(rec.requests) == 1

    body = {
        "error": "Monthly limit reached",
        "code": "quota_exceeded",
        "quota": {"used": 100, "limit": 100, "remaining": 0, "resets_at": "2027-01-01T00:00:00+00:00"},
        "upgrade_url": "https://novumsearch.com/search/account",
    }
    rec = Recorder([status(402, body)])
    with pytest.raises(QuotaExceededError) as info:
        client(rec, api_key="nsk_x").search("robots")
    assert len(rec.requests) == 1
    assert info.value.quota["limit"] == 100 and info.value.upgrade_url.endswith("/account")


def test_hidden_and_locked(search_body):
    hidden = {
        "count": 7,
        "newer_than_days": 30,
        "upgrade_url": "https://novumsearch.com/search/account",
        "message": "7 newer",
    }
    rec = Recorder([ok({**search_body, "hidden": hidden})])
    res = client(rec).search("robots")
    assert res.hidden is not None and res.hidden.count == 7 and res.hidden.newer_than_days == 30

    rec = Recorder([ok(search_body)])
    assert client(rec).search("robots").hidden is None

    locked = {
        "domain": "new.ai",
        "name": "New",
        "discovered_at": "2026-12-09T00:00:00+00:00",
        "locked": True,
        "upgrade_url": "https://novumsearch.com/search/account",
        "message": "Discovered recently",
    }
    rec = Recorder([ok(locked)])
    site = client(rec).website("new.ai")
    assert site.locked and site.upgrade_url and site.summary == ""


def test_api_key_needs_https(monkeypatch):
    monkeypatch.delenv("NOVUM_SEARCH_API_KEY", raising=False)
    with pytest.raises(NovumError, match="unencrypted"):
        Novum(api_key="nsk_x", base_url="http://novumsearch.com")
    with pytest.raises(NovumError, match="unencrypted"):
        Novum(api_key="nsk_x", base_url="ftp://example.com")
    assert Novum(api_key="nsk_x", base_url="http://localhost:8080").authenticated
    assert Novum(api_key="nsk_x", base_url="http://127.0.0.1:8080").authenticated
    assert not Novum(base_url="http://novumsearch.com").authenticated  # anonymous over http is allowed


def test_api_key_not_in_public_attributes():
    c = Novum(api_key="nsk_secret")
    assert "nsk_secret" not in repr(c)
    assert not any("nsk_secret" in repr(v) for k, v in vars(c).items() if not k.startswith("_"))
    assert not hasattr(c, "headers")
