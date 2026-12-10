"""Daily discovery digest: yesterday's new websites for a few topics, as Markdown.

Run it from cron or a scheduled CI job and send the output wherever you like:

    pip install novum-search
    python daily_digest.py > digest.md
"""
from datetime import date

from novum_search import Novum, RateLimitError

TOPICS = [
    "AI agents for businesses",
    "developer tools and APIs",
    "climate and energy technology",
]

client = Novum()
lines = [f"# New websites, {date.today():%Y-%m-%d}", ""]
for topic in TOPICS:
    try:
        res = client.search(topic, discovered_within="1d")
    except RateLimitError as e:
        lines.append(f"_Skipped {topic}: rate limited, retry in {e.retry_after} s._")
        continue
    lines += [f"## {topic}", ""]
    if not res.results:
        lines += ["_Nothing new._", ""]
        continue
    for r in res:
        lines.append(f"- [{r.name}]({r.url}): {r.summary}")
    lines.append("")
lines.append("_Dates are when Novum Search first saw each website, not launch dates._")
print("\n".join(lines))
