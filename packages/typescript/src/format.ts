import type { SearchResponse, SearchResult, Website } from "./types.js";

export type Format = "text" | "json" | "jsonl" | "md" | "csv";

const date = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : "");

export interface Style {
  bold: (s: string) => string;
  dim: (s: string) => string;
  green: (s: string) => string;
  cyan: (s: string) => string;
}

export const plain: Style = { bold: (s) => s, dim: (s) => s, green: (s) => s, cyan: (s) => s };
export const ansi: Style = {
  bold: (s) => `\x1b[1m${s}\x1b[22m`,
  dim: (s) => `\x1b[2m${s}\x1b[22m`,
  green: (s) => `\x1b[32m${s}\x1b[39m`,
  cyan: (s) => `\x1b[36m${s}\x1b[39m`,
};

/** Results without the raw API payload, for JSON output. */
export function publicResponse(query: string, res: Omit<SearchResponse, "raw" | "results">, results: SearchResult[]) {
  return {
    query,
    total: res.total,
    location: res.location,
    similar: res.similar,
    filters: res.filters,
    nextOffset: res.nextOffset,
    hidden: res.hidden,
    results,
  };
}

export function header(res: Omit<SearchResponse, "raw" | "results">, shown: number): string {
  const parts: string[] = [];
  if (res.total) parts.push(`${res.total.exact ? "" : "about "}${res.total.value.toLocaleString("en-US")} results`);
  parts.push(`showing ${shown}`);
  if (res.similar) parts.push(`similar to ${res.similar.domain}`);
  if (res.location) parts.push(res.location.fallback ? `nothing in ${res.location.label}, showing everywhere` : `in ${res.location.label}`);
  parts.push(...res.filters);
  return parts.join(" · ");
}

export function text(results: SearchResult[], startAt: number, s: Style): string {
  const width = String(startAt + results.length).length;
  return results
    .map((r, i) => {
      const n = String(startAt + i + 1).padStart(width, " ");
      const pad = " ".repeat(width + 2);
      const dates = [r.discoveredAt && `discovered ${date(r.discoveredAt)}`, r.registeredAt && `registered ${date(r.registeredAt)}`]
        .filter(Boolean)
        .join(" · ");
      return [
        `${s.dim(`${n}.`)} ${s.bold(r.name)} ${s.dim("—")} ${s.green(r.domain)}`,
        r.summary ? `${pad}${r.summary}` : "",
        `${pad}${s.cyan(r.url)}${dates ? s.dim(` · ${dates}`) : ""}`,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

const mdCell = (s: string) => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");

export function markdown(results: SearchResult[]): string {
  const rows = results.map(
    (r) => `| [${mdCell(r.name)}](${r.url}) | ${mdCell(r.summary)} | ${date(r.discoveredAt)} | ${date(r.registeredAt)} |`,
  );
  return ["| Website | Summary | Discovered | Registered |", "|---|---|---|---|", ...rows].join("\n");
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const CSV_COLUMNS = ["domain", "url", "name", "summary", "discovered_at", "registered_at", "similarity"] as const;

export function csv(results: SearchResult[], withHeader = true): string {
  const rows = results.map((r) =>
    [r.domain, r.url, r.name, r.summary, r.discoveredAt, r.registeredAt, r.similarity].map(csvCell).join(","),
  );
  return (withHeader ? [CSV_COLUMNS.join(","), ...rows] : rows).join("\n");
}

export function websiteText(w: Website, s: Style): string {
  const lines: Array<[string, string | undefined]> = [
    ["URL", w.url],
    ["Summary", w.summary],
    ["Products / services", w.productsOrServices],
    ["Customers", w.targetCustomers],
    ["Category", [w.mainCategory, w.primaryNiche].filter(Boolean).join(" › ") || undefined],
    ["Location", [w.city, w.state, w.country].filter(Boolean).join(", ") || undefined],
    ["Language", w.lang],
    ["Technologies", w.technologies.join(", ") || undefined],
    ["Links", w.links.join(", ") || undefined],
    ["Discovered", date(w.discoveredAt) || undefined],
    ["Registered", date(w.registeredAt) || undefined],
    ["Note", w.locked ? w.message ?? "Discovered recently: details are not available." : undefined],
  ];
  return [s.bold(`${w.name} — ${w.domain}`), ...lines.filter(([, v]) => v).map(([k, v]) => `${s.dim(`${k}:`.padEnd(21))}${v}`)].join(
    "\n",
  );
}

export function websiteMarkdown(w: Website): string {
  const rows: Array<[string, string | undefined]> = [
    ["Summary", w.summary],
    ["Products / services", w.productsOrServices],
    ["Customers", w.targetCustomers],
    ["Category", [w.mainCategory, w.primaryNiche].filter(Boolean).join(" › ") || undefined],
    ["Location", [w.city, w.state, w.country].filter(Boolean).join(", ") || undefined],
    ["Technologies", w.technologies.join(", ") || undefined],
    ["Discovered", date(w.discoveredAt) || undefined],
    ["Registered", date(w.registeredAt) || undefined],
    ["Note", w.locked ? w.message ?? "Discovered recently: details are not available." : undefined],
  ];
  return [`### [${w.name}](${w.url})`, "", ...rows.filter(([, v]) => v).map(([k, v]) => `- **${k}:** ${mdCell(v ?? "")}`)].join("\n");
}
