"""New AI developer tools first seen in the last 30 days, as JSON lines.

    pip install novum-search
    python new_ai_dev_tools.py
"""
import json

from novum_search import Novum

client = Novum()
for r in client.search_all("AI tools for software developers", discovered_within="30d", max_results=20):
    print(json.dumps({"name": r.name, "url": r.url, "first_seen": r.discovered_at.date().isoformat(), "summary": r.summary}))
