import type { SearchResponse, SearchResult, Website } from "./types.js";

export type Format = "text" | "json" | "jsonl" | "md" | "csv";

/** Removes control characters (ANSI / OSC escape sequences etc.) from third-party text before it reaches a
 * terminal; keeps newlines when `keepNewlines`. */
export function clean(s: string | null | undefined, keepNewlines = false): string {
  const t = String(s ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  return keepNewlines ? t : t.replace(/\n/g, " ");
}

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
  return clean(parts.join(" · "));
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
        `${s.dim(`${n}.`)} ${s.bold(clean(r.name))} ${s.dim("—")} ${s.green(clean(r.domain))}`,
        r.summary ? `${pad}${clean(r.summary)}` : "",
        `${pad}${s.cyan(clean(r.url))}${dates ? s.dim(` · ${clean(dates)}`) : ""}`,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

/** Third-party text as inert Markdown: no links, images, HTML or table breaks. */
export const mdCell = (s: string) =>
  clean(s.replace(/\r?\n/g, " ")).replace(/[\\`*_{}[\]()<>#!|~]/g, (c) => `\\${c}`);
/** Only https URLs of plain hostnames go into Markdown link targets. */
const mdUrl = (u: string) => (/^https:\/\/[a-z0-9.-]+$/i.test(u) ? u : encodeURI(clean(u)).replace(/[()]/g, (c) => (c === "(" ? "%28" : "%29")));

export function markdown(results: SearchResult[]): string {
  const rows = results.map(
    (r) => `| [${mdCell(r.name)}](${mdUrl(r.url)}) | ${mdCell(r.summary)} | ${date(r.discoveredAt)} | ${date(r.registeredAt)} |`,
  );
  return ["| Website | Summary | Discovered | Registered |", "|---|---|---|---|", ...rows].join("\n");
}

const csvCell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : clean(String(v), true);
  // spreadsheet formula injection: text from websites must never start a formula
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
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
  return [
    s.bold(clean(`${w.name} — ${w.domain}`)),
    ...lines.filter(([, v]) => v).map(([k, v]) => `${s.dim(`${k}:`.padEnd(21))}${clean(v)}`),
  ].join(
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
  return [`### [${mdCell(w.name)}](${mdUrl(w.url)})`, "", ...rows.filter(([, v]) => v).map(([k, v]) => `- **${k}:** ${mdCell(v ?? "")}`)].join("\n");
}
