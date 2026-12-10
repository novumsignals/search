"""Typed response models. Every model keeps the untouched JSON in ``raw``."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, Iterator, List, Optional


def parse_datetime(value: Any) -> Optional[datetime]:
    """ISO 8601 string -> aware datetime (None when missing or unparseable)."""
    if not value or not isinstance(value, str):
        return None
    text = value.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        return datetime.fromisoformat(text)
    except ValueError:
        # Python < 3.11 accepts only 0, 3 or 6 fractional digits
        if "." in text:
            head, _, tail = text.partition(".")
            digits = "".join(ch for ch in tail if ch.isdigit())
            zone = tail[len(digits) :]
            try:
                return datetime.fromisoformat(f"{head}.{digits[:6].ljust(6, '0')}{zone}")
            except ValueError:
                return None
        return None


@dataclass(frozen=True)
class SearchResult:
    """One website in a result list."""

    domain: str
    name: str
    summary: str
    discovered_at: Optional[datetime]
    """When Novum Search first saw the website. Not a confirmed launch date."""
    registered_at: Optional[datetime]
    """Registration date of the domain (RDAP), when known."""
    similarity: Optional[float]
    raw: Dict[str, Any] = field(repr=False, compare=False, default_factory=dict)

    @property
    def url(self) -> str:
        return f"https://{self.domain}"

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> SearchResult:
        return cls(
            domain=data.get("domain") or "",
            name=data.get("name") or data.get("domain") or "",
            summary=data.get("summary") or "",
            discovered_at=parse_datetime(data.get("discovered_at")),
            registered_at=parse_datetime(data.get("registered_at")),
            similarity=data.get("similarity"),
            raw=data,
        )


@dataclass(frozen=True)
class Total:
    value: int
    exact: bool
    """False: ``value`` is an estimate of how many websites match."""


@dataclass(frozen=True)
class Location:
    """A place the API detected in the query and searched in."""

    type: str
    label: str
    fallback: bool
    """True: nothing was found there, so the results are from everywhere."""


@dataclass(frozen=True)
class SimilarTo:
    """Set when the query was a domain: the results are websites similar to it."""

    domain: str
    name: str
    failed: bool
    """True: the website could not be read, so there are no results."""


@dataclass(frozen=True)
class Hidden:
    """Websites discovered in the last ``newer_than_days`` days that were left out of the answer."""

    count: int
    newer_than_days: int
    upgrade_url: Optional[str]
    message: Optional[str]


@dataclass(frozen=True)
class SearchResponse:
    query: str
    results: List[SearchResult]
    offset: int
    next_offset: Optional[int]
    """Offset of the next page, or None when there are no more results."""
    total: Optional[Total]
    location: Optional[Location]
    similar: Optional[SimilarTo]
    filters: List[str]
    """Human-readable labels of the filters that were applied."""
    took_ms: Optional[int]
    hidden: Optional[Hidden] = None
    """Set when newer websites were left out of the answer; None otherwise."""
    raw: Dict[str, Any] = field(repr=False, compare=False, default_factory=dict)

    def __iter__(self) -> Iterator[SearchResult]:
        return iter(self.results)

    def __len__(self) -> int:
        return len(self.results)

    @property
    def has_more(self) -> bool:
        return self.next_offset is not None

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> SearchResponse:
        total = data.get("total")
        loc = data.get("location")
        sim = data.get("similar")
        hid = data.get("hidden")
        return cls(
            query=data.get("q") or "",
            results=[SearchResult.from_dict(r) for r in data.get("results") or []],
            offset=int(data.get("offset") or 0),
            next_offset=data.get("next_offset"),
            total=Total(int(total.get("value") or 0), bool(total.get("exact"))) if isinstance(total, dict) else None,
            location=Location(loc.get("type") or "", loc.get("label") or "", bool(loc.get("fallback")))
            if isinstance(loc, dict)
            else None,
            similar=SimilarTo(
                sim.get("domain") or "", sim.get("name") or sim.get("domain") or "", bool(sim.get("failed"))
            )
            if isinstance(sim, dict)
            else None,
            filters=list(data.get("filters") or []),
            took_ms=data.get("took_ms"),
            hidden=Hidden(
                int(hid.get("count") or 0),
                int(hid.get("newer_than_days") or 0),
                hid.get("upgrade_url") or None,
                hid.get("message") or None,
            )
            if isinstance(hid, dict)
            else None,
            raw=data,
        )


@dataclass(frozen=True)
class Website:
    """What Novum Search knows about one website. Fields the API did not return are None / empty."""

    domain: str
    name: str
    summary: str
    title: Optional[str]
    meta_description: Optional[str]
    products_or_services: Optional[str]
    target_customers: Optional[str]
    main_category: Optional[str]
    category: Optional[str]
    primary_niche: Optional[str]
    industry: Optional[str]
    segment: Optional[str]
    business_type: Optional[str]
    types: List[str]
    tags: List[str]
    lang: Optional[str]
    country: Optional[str]
    state: Optional[str]
    city: Optional[str]
    technologies: List[str]
    links: List[str]
    """Labels of notable links found on the site (e.g. "Privacy policy", "Online booking")."""
    final_url: Optional[str]
    screenshot_url: Optional[str]
    discovered_at: Optional[datetime]
    registered_at: Optional[datetime]
    analyzed_at: Optional[datetime]
    locked: bool = False
    """True: discovered in the last 30 days and left out for your access (only domain, name, discovered_at)."""
    upgrade_url: Optional[str] = None
    message: Optional[str] = None
    raw: Dict[str, Any] = field(repr=False, compare=False, default_factory=dict)

    @property
    def url(self) -> str:
        return f"https://{self.domain}"

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> Website:
        def lst(key: str) -> List[str]:
            value = data.get(key)
            if isinstance(value, list):
                return [str(v) for v in value if v not in (None, "")]
            return [str(value)] if value else []

        return cls(
            domain=data.get("domain") or "",
            name=data.get("name") or data.get("domain") or "",
            summary=data.get("summary") or "",
            title=data.get("title"),
            meta_description=data.get("meta_description"),
            products_or_services=data.get("products_or_services"),
            target_customers=data.get("target_customers"),
            main_category=data.get("main_category"),
            category=data.get("category"),
            primary_niche=data.get("primary_niche"),
            industry=data.get("industry"),
            segment=data.get("segment"),
            business_type=data.get("business_type"),
            types=lst("types"),
            tags=lst("tags"),
            lang=data.get("lang"),
            country=data.get("geo_country"),
            state=data.get("geo_state"),
            city=data.get("geo_city"),
            technologies=lst("technologies"),
            links=lst("links"),
            final_url=data.get("final_url"),
            screenshot_url=data.get("screenshot_url"),
            discovered_at=parse_datetime(data.get("discovered_at")),
            registered_at=parse_datetime(data.get("registered_at")),
            analyzed_at=parse_datetime(data.get("analyzed_at")),
            locked=bool(data.get("locked")),
            upgrade_url=data.get("upgrade_url") or None,
            message=data.get("message") or None,
            raw=data,
        )


@dataclass(frozen=True)
class FilterValue:
    """One valid value for a filter (from :meth:`Novum.filter_values`)."""

    value: str
    label: str
    count: Optional[int]
    kind: Optional[str] = None

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> FilterValue:
        return cls(
            value=str(data.get("value") or ""),
            label=str(data.get("label") or data.get("value") or ""),
            count=data.get("count"),
            kind=data.get("kind"),
        )
