"""Real API calls (a handful). Run with NOVUM_SEARCH_LIVE=1 pytest -m live."""

import os

import pytest

from novum_search import BadRequestError, NotFoundError, Novum

pytestmark = [
    pytest.mark.live,
    pytest.mark.skipif(os.environ.get("NOVUM_SEARCH_LIVE") != "1", reason="set NOVUM_SEARCH_LIVE=1"),
]


@pytest.fixture(scope="module")
def client():
    with Novum() as c:
        yield c


def test_live_search(client):
    res = client.search("AI coding tools")
    assert res.results and all(r.domain and r.summary for r in res.results)
    assert res.results[0].discovered_at is not None


def test_live_filtered_and_detail(client):
    res = client.search("robotics", discovered_within="90d")
    assert "discovered in the last 90 days" in res.filters
    site = client.website(res.results[0].domain)
    assert site.domain == res.results[0].domain


def test_live_errors(client):
    with pytest.raises(BadRequestError):
        client._get("/api/public/search", [("q", "x")])  # bypasses the client-side check on purpose
    with pytest.raises(NotFoundError):
        client.website("this-domain-does-not-exist-novum.example")
