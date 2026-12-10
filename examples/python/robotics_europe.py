"""Robotics companies discovered in the last 90 days in several European countries, deduplicated.

    pip install novum-search
    python robotics_europe.py
"""
from novum_search import Novum

COUNTRIES = ["de", "fr", "nl", "ch", "at", "pl"]

client = Novum()
seen = set()
for country in COUNTRIES:
    res = client.search("robotics company building robots", country=country, discovered_within="90d")
    for r in res:
        if r.domain in seen:
            continue
        seen.add(r.domain)
        print(f"{country.upper()}  {r.discovered_at:%Y-%m-%d}  {r.url:<40} {r.summary[:90]}")
