import json
from typing import Any, Callable, Dict, List

import httpx
import pytest

SEARCH = {
    "q": "new robotics companies",
    "results": [
        {
            "domain": "orbita-robotics.de",
            "name": "Orbita Robotics",
            "summary": "Autonomous inspection robots.",
            "discovered_at": "2026-12-05T02:56:49.315000+00:00",
            "registered_at": "2026-11-20T10:00:00+00:00",
            "similarity": 0.547,
        },
        {
            "domain": "purerobotics.ai",
            "name": "Pure Robotics",
            "summary": "Robot fleet software.",
            "discovered_at": "2026-08-11T20:39:20.875+00:00",
            "registered_at": None,
            "similarity": 0.5,
        },
    ],
    "offset": 0,
    "location": None,
    "total": {"value": 5500, "exact": False},
    "similar": None,
    "next_offset": 2,
    "took_ms": 120,
}


class Recorder:
    def __init__(self, responses: List[Callable[[httpx.Request], httpx.Response]]) -> None:
        self.responses = list(responses)
        self.requests: List[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        handler = self.responses.pop(0) if len(self.responses) > 1 else self.responses[0]
        return handler(request)


def ok(body: Dict[str, Any]) -> Callable[[httpx.Request], httpx.Response]:
    return lambda req: httpx.Response(200, json=body)


def status(code: int, body: Any = None, headers: Dict[str, str] = None) -> Callable[[httpx.Request], httpx.Response]:
    def handler(req: httpx.Request) -> httpx.Response:
        if isinstance(body, str):
            return httpx.Response(code, text=body, headers=headers or {})
        return httpx.Response(
            code,
            content=json.dumps(body or {}).encode(),
            headers={"content-type": "application/json", **(headers or {})},
        )

    return handler


@pytest.fixture
def search_body() -> Dict[str, Any]:
    return json.loads(json.dumps(SEARCH))


@pytest.fixture(autouse=True)
def _no_env_key(monkeypatch: pytest.MonkeyPatch) -> None:
    """Unit tests never pick up a real key from the developer's shell."""
    monkeypatch.delenv("NOVUM_SEARCH_API_KEY", raising=False)
