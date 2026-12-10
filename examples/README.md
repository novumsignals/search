# Examples

Short, runnable programs against the live API. No key needed.

| File | |
|---|---|
| [python/new_ai_dev_tools.py](python/new_ai_dev_tools.py) | New AI developer tools from the last 30 days, JSON lines |
| [python/robotics_europe.py](python/robotics_europe.py) | Robotics companies in six European countries, deduplicated |
| [python/daily_digest.py](python/daily_digest.py) | Yesterday's new websites for a few topics, as Markdown |
| [typescript/alternatives.ts](typescript/alternatives.ts) | New alternatives to a product (similar + recent search) |
| [typescript/agent_tool.ts](typescript/agent_tool.ts) | The SDK as a function-calling tool for any LLM |
| [cli/quantum.sh](cli/quantum.sh) | Quantum computing websites as a Markdown table |
| [cli/export_csv.sh](cli/export_csv.sh) | Yesterday's discoveries in a country, as CSV |

Python: `pip install novum-search`. TypeScript: `npm install novum-search` and run with `npx tsx <file>`.
Each run makes 1–10 search requests; see the [rate limits](../docs/authentication.md#rate-limits).
