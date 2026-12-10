"""Python client for Novum Search — search engine for the newest websites on the internet.

https://novumsearch.com · https://github.com/novumsignals/search
"""

from ._client import DISCOVERED_WITHIN, MAX_DEPTH, PAGE_SIZE, REGISTERED_WITHIN, AsyncNovum, Novum
from ._errors import (
    APIConnectionError,
    APIError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    NotFoundError,
    NovumError,
    QuotaExceededError,
    RateLimitError,
    ServerError,
)
from ._models import FilterValue, Hidden, Location, SearchResponse, SearchResult, SimilarTo, Total, Website
from ._version import __version__

__all__ = [
    "Novum",
    "AsyncNovum",
    "SearchResponse",
    "SearchResult",
    "Website",
    "FilterValue",
    "Total",
    "Location",
    "SimilarTo",
    "Hidden",
    "NovumError",
    "APIError",
    "APIConnectionError",
    "APITimeoutError",
    "AuthenticationError",
    "QuotaExceededError",
    "BadRequestError",
    "NotFoundError",
    "RateLimitError",
    "ServerError",
    "PAGE_SIZE",
    "MAX_DEPTH",
    "DISCOVERED_WITHIN",
    "REGISTERED_WITHIN",
    "__version__",
]
