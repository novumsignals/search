import { parseArgs } from "node:util";
import { DISCOVERED_WITHIN, MAX_DEPTH, Novum, PAGE_SIZE, REGISTERED_WITHIN } from "./client.js";
import {
  APIConnectionError,
  APIError,
  AuthenticationError,
  NotFoundError,
  QuotaExceededError,
  RateLimitError,
  ServerError,
} from "./errors.js";
import { ansi, clean, csv, type Format, header, markdown, plain, publicResponse, text, websiteMarkdown, websiteText } from "./format.js";
import type { DiscoveredWithin, FilterField, RegisteredWithin, SearchResponse, SearchResult } from "./types.js";
import { VERSION } from "./version.js";

export const EXIT = { OK: 0, NO_RESULTS: 1, USAGE: 2, API: 3, RATE_LIMIT: 4, UNAVAILABLE: 5, AUTH: 6, QUOTA: 7 } as const;

const HELP = `novum-search ${VERSION} — search the newest websites on the internet (https://novumsearch.com)

Usage
  novum-search <query> [options]           search by meaning
  novum-search --similar <domain>          websites similar to a domain
  novum-search --website <domain>          what Novum Search knows about one website
  novum-search --values <field> <prefix>   valid filter values (field: tech, loc, page, link)

Output
  --json            JSON object (query, total, filters, nextOffset, results)
  --jsonl           one JSON result per line
  --md              Markdown table
  --csv             CSV with a header row
  -n, --limit <n>   number of results, 1-${MAX_DEPTH} (default ${PAGE_SIZE}; >10 makes one request per 10)
  --offset <n>      skip the first n results
  --no-color        plain text (also NO_COLOR=1)

Filters
  --discovered <w>  first seen by Novum Search within ${DISCOVERED_WITHIN.join(" | ")}
  --registered <w>  domain registered within ${REGISTERED_WITHIN.join(" | ")} (1y+ = older)
  --country <cc>    ISO country code, e.g. de
  --city <name>     English city name, e.g. Vienna
  --tech <name>     uses a technology (exact name, repeatable), e.g. Shopify, Next.js
  --not-tech <name> does not use a technology (repeatable)
  --page <path>     has an internal page (repeatable), e.g. pricing, careers
  --links-to <d>    links to a domain (repeatable), e.g. shopify.com
  --anywhere        ignore a place named in the query
  With filters the query is optional: newest matching websites are listed first.

Account
  NOVUM_SEARCH_API_KEY=nsk_...   your own limits (free key from https://novumsearch.com/search/account)
  --api-key <key>   same, for one call (the environment variable keeps the key out of your shell history)
  --no-api-key      ignore NOVUM_SEARCH_API_KEY and search anonymously
  Without a key, limits count per IP address.

Exit codes
  0 results found · 1 no results · 2 usage error · 3 API error · 4 rate limited · 5 service unreachable
  6 API key rejected · 7 monthly limit reached

Examples
  npx novum-search "new AI coding tools"
  npx novum-search "quantum computing" --json
  npx novum-search "new developer tools" --limit 20 --discovered 30d --md
  npx novum-search --discovered 1d --country de --csv > today-de.csv
  npx novum-search --similar linear.app

Results are automated summaries of public websites. "discovered" is when Novum Search first saw a site,
not a confirmed launch date. Terms: https://novumsearch.com/search/terms
`;

interface Io {
  out: (s: string) => void;
  err: (s: string) => void;
  isTTY: boolean;
  env: Record<string, string | undefined>;
}

class UsageError extends Error {}

function fail(io: Io, message: string, code: number): number {
  io.err(`novum-search: ${clean(message, true)}`);
  return code;
}

export async function run(argv: string[], io: Io, client?: Novum): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        json: { type: "boolean" },
        jsonl: { type: "boolean" },
        md: { type: "boolean" },
        markdown: { type: "boolean" },
        csv: { type: "boolean" },
        limit: { type: "string", short: "n" },
        offset: { type: "string" },
        "no-color": { type: "boolean" },
        discovered: { type: "string" },
        registered: { type: "string" },
        country: { type: "string" },
        city: { type: "string" },
        tech: { type: "string", multiple: true },
        "not-tech": { type: "string", multiple: true },
        page: { type: "string", multiple: true },
        "links-to": { type: "string", multiple: true },
        anywhere: { type: "boolean" },
        similar: { type: "string" },
        website: { type: "string" },
        values: { type: "string" },
        "base-url": { type: "string" },
        "api-key": { type: "string" },
        "no-api-key": { type: "boolean" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (e) {
    return fail(io, `${(e as Error).message}\nRun novum-search --help for usage.`, EXIT.USAGE);
  }
  const { values: o, positionals } = parsed;
  if (o.help) {
    io.out(HELP);
    return EXIT.OK;
  }
  if (o.version) {
    io.out(VERSION);
    return EXIT.OK;
  }

  const formats = (["json", "jsonl", "csv"] as const).filter((f) => o[f]);
  if (o.md || o.markdown) formats.push("md" as never);
  if (formats.length > 1) return fail(io, "choose one of --json, --jsonl, --md, --csv", EXIT.USAGE);
  const format: Format = (formats[0] as Format | undefined) ?? "text";
  const color = format === "text" && io.isTTY && !o["no-color"] && !io.env.NO_COLOR;
  const style = color ? ansi : plain;
  if (o["api-key"] !== undefined && o["no-api-key"]) return fail(io, "choose --api-key or --no-api-key", EXIT.USAGE);
  const apiKey = o["no-api-key"] ? "" : (o["api-key"] ?? io.env.NOVUM_SEARCH_API_KEY);
  const novum = client ?? new Novum({ baseUrl: o["base-url"], userAgent: "novum-search-cli", apiKey });

  try {
    const int = (v: string | undefined, name: string, def: number, min: number, max: number) => {
      if (v === undefined) return def;
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max) throw new UsageError(`${name} must be an integer between ${min} and ${max}`);
      return n;
    };
    const limit = int(o.limit, "--limit", PAGE_SIZE, 1, MAX_DEPTH);
    const offset = int(o.offset, "--offset", 0, 0, MAX_DEPTH - 1);
    const query = positionals.join(" ").trim();

    if (o.values) {
      if (!["tech", "loc", "page", "link"].includes(o.values))
        throw new UsageError("--values field must be one of tech, loc, page, link");
      const values = await novum.filterValues(o.values as FilterField, query);
      if (format === "json") io.out(JSON.stringify(values, null, 2));
      else if (format === "jsonl") for (const v of values) io.out(JSON.stringify(v));
      else if (format === "csv") io.out(["value,label,count", ...values.map((v) => `${JSON.stringify(v.value)},${JSON.stringify(v.label)},${v.count ?? ""}`)].join("\n"));
      else for (const v of values) io.out(`${clean(v.value)}${v.count !== null ? style.dim(`  (${v.count})`) : ""}`);
      return values.length ? EXIT.OK : EXIT.NO_RESULTS;
    }

    if (o.website) {
      const w = await novum.website(o.website);
      const { raw: _raw, ...rest } = w;
      if (format === "json" || format === "jsonl") io.out(JSON.stringify(rest, format === "json" ? null : undefined, format === "json" ? 2 : undefined));
      else if (format === "md") io.out(websiteMarkdown(w));
      else if (format === "csv") throw new UsageError("--csv is not available with --website");
      else io.out(websiteText(w, style));
      return EXIT.OK;
    }

    const filters = {
      discoveredWithin: o.discovered as DiscoveredWithin | undefined,
      registeredWithin: o.registered as RegisteredWithin | undefined,
      country: o.country,
      city: o.city,
      technologies: o.tech,
      excludeTechnologies: o["not-tech"],
      hasPages: o.page,
      linksTo: o["links-to"],
      anywhere: o.anywhere,
    };
    let q: string;
    if (o.similar) {
      if (query) throw new UsageError("--similar takes a domain, not a query");
      if (!o.similar.includes(".")) throw new UsageError("--similar must be a domain, e.g. linear.app");
      q = o.similar.trim();
    } else {
      q = query;
      const hasFilter = Object.entries(filters).some(([k, v]) => k !== "anywhere" && v !== undefined);
      if (!q && !hasFilter) throw new UsageError("missing query. Example: novum-search \"new AI coding tools\"");
    }

    const results: SearchResult[] = [];
    let first: SearchResponse | null = null;
    let next: number | null = offset;
    while (next !== null && results.length < limit) {
      const page: SearchResponse = await novum.search(q || null, {
        ...(o.similar ? {} : filters),
        offset: next,
        limit: Math.min(PAGE_SIZE, limit - results.length),
      });
      first ??= page;
      results.push(...page.results);
      next = page.results.length ? page.nextOffset : null;
    }
    const meta = first!;
    if (meta.similar?.failed) {
      io.err(`novum-search: could not read ${clean(meta.similar.domain)}; nothing to compare with`);
      return EXIT.NO_RESULTS;
    }
    const { raw: _raw, results: _r, ...rest } = meta;
    if (format === "json") io.out(JSON.stringify(publicResponse(q, { ...rest, nextOffset: next }, results), null, 2));
    else if (format === "jsonl") for (const r of results) io.out(JSON.stringify(r));
    else if (format === "csv") io.out(csv(results));
    else if (format === "md") io.out(results.length ? markdown(results) : "_No results._");
    else {
      io.err(style.dim(header(rest, results.length)));
      if (results.length) io.out(text(results, offset, style));
      else io.out("No results. Try a broader description or fewer filters.");
      if (next !== null) io.err(style.dim(`\nMore: --offset ${next}`));
    }
    if (meta.hidden && meta.hidden.count > 0 && format !== "json") {
      io.err(
        style.dim(clean(
          `\n${meta.hidden.message ?? `${meta.hidden.count} newer websites (last ${meta.hidden.newerThanDays} days) were left out.`}` +
            (meta.hidden.upgradeUrl && !(meta.hidden.message ?? "").includes(meta.hidden.upgradeUrl) ? ` ${meta.hidden.upgradeUrl}` : ""),
        true)),
      );
    }
    return results.length ? EXIT.OK : EXIT.NO_RESULTS;
  } catch (e) {
    if (e instanceof UsageError || e instanceof RangeError) return fail(io, e.message, EXIT.USAGE);
    if (e instanceof RateLimitError)
      return fail(io, `${e.message}${e.retryAfter !== null ? ` (retry in ${Math.ceil(e.retryAfter)} s)` : ""}`, EXIT.RATE_LIMIT);
    if (e instanceof AuthenticationError)
      return fail(io, `API key rejected (${e.message}). Check NOVUM_SEARCH_API_KEY or create a key at https://novumsearch.com/search/account`, EXIT.AUTH);
    if (e instanceof QuotaExceededError) return fail(io, e.message, EXIT.QUOTA);
    if (e instanceof NotFoundError) return fail(io, `${o.website ?? "website"} is not in the Novum Search index`, EXIT.NO_RESULTS);
    if (e instanceof ServerError || e instanceof APIConnectionError) return fail(io, e.message, EXIT.UNAVAILABLE);
    if (e instanceof APIError) return fail(io, e.message, EXIT.API);
    return fail(io, (e as Error)?.message ?? String(e), EXIT.API);
  }
}
