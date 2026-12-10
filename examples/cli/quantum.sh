#!/usr/bin/env bash
# New quantum computing websites from the last 90 days, as a Markdown table.
set -euo pipefail
npx -y novum-search "quantum computing company" --discovered 90d --limit 20 --md
