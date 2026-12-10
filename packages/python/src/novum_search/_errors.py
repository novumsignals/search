from __future__ import annotations

from typing import Any, Dict, Optional


class NovumError(Exception):
    """Base class of every error raised by this package."""


class APIConnectionError(NovumError):
    """The API could not be reached (DNS, TLS, connection reset...)."""


class APITimeoutError(APIConnectionError):
    """The request took longer than the client's timeout."""


class APIError(NovumError):
    """The API answered with an HTTP error status."""

    def __init__(self, message: str, *, status_code: int, body: Any = None) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.body = body

    def __repr__(self) -> str:
        return f"{type(self).__name__}(status_code={self.status_code}, message={self.message!r})"


class BadRequestError(APIError):
    """400: the request is invalid (e.g. query shorter than 3 characters, unknown filter value)."""


class AuthenticationError(APIError):
    """401: the API key (or OAuth token) is missing, revoked or mistyped. Never falls back to anonymous use."""


class QuotaExceededError(APIError):
    """402: the account's monthly limit is reached.

    ``quota`` is ``{used, limit, remaining, resets_at}`` and ``upgrade_url`` a link with more information, when the API
    sent them.
    """

    def __init__(self, message: str, *, status_code: int = 402, body: Any = None) -> None:
        super().__init__(message, status_code=status_code, body=body)
        data = body if isinstance(body, dict) else {}
        self.quota: Optional[Dict[str, Any]] = data.get("quota") if isinstance(data.get("quota"), dict) else None
        self.upgrade_url: Optional[str] = data.get("upgrade_url") or None


class NotFoundError(APIError):
    """404: the website is not in the index (or is hidden as parked / not a business site)."""


class RateLimitError(APIError):
    """429: too many requests from your network, or the service is busy.

    ``retry_after`` is the number of seconds to wait, when the API said so.
    """

    def __init__(
        self, message: str, *, status_code: int = 429, body: Any = None, retry_after: Optional[float] = None
    ) -> None:
        super().__init__(message, status_code=status_code, body=body)
        self.retry_after = retry_after


class ServerError(APIError):
    """5xx: something went wrong on our side. Safe to retry later."""


def error_for_status(status: int, message: str, body: Any, retry_after: Optional[float]) -> APIError:
    if status == 400:
        return BadRequestError(message, status_code=status, body=body)
    if status == 401:
        return AuthenticationError(message, status_code=status, body=body)
    if status == 402:
        return QuotaExceededError(message, status_code=status, body=body)
    if status == 404:
        return NotFoundError(message, status_code=status, body=body)
    if status == 429:
        return RateLimitError(message, status_code=status, body=body, retry_after=retry_after)
    if status >= 500:
        return ServerError(message, status_code=status, body=body)
    return APIError(message, status_code=status, body=body)
