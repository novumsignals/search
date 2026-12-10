#!/usr/bin/env bash
# Everything Novum Search discovered yesterday in one country, exported to CSV (newest first, up to 100 rows).
# Usage: ./export_csv.sh [country]   e.g. ./export_csv.sh de
set -euo pipefail
country="${1:-de}"
out="new-websites-${country}-$(date +%F).csv"
npx -y novum-search --discovered 1d --country "$country" --limit 100 --csv > "$out"
echo "wrote $out ($(($(wc -l < "$out") - 1)) websites)"
