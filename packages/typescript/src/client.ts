import {
  APIConnectionError,
  APITimeoutError,
  NovumError,
  RateLimitError,
  ServerError,
  errorForStatus,
} from "./errors.js";
import type {
  DiscoveredWithin,
  FilterField,
  FilterValue,
  RegisteredWithin,
  SearchOptions,
  SearchResponse,
  SearchResult,
  Website,
} from "./types.js";
import { VERSION } from "./version.js";

export const DEFAULT_BASE_URL = "https://novumsearch.com";
/** The API returns at most 10 results per request. */
export const PAGE_SIZE = 10;
/** The API returns at most 100 results per query. */
export const MAX_DEPTH = 100;
export const DISCOVERED_WITHIN: readonly DiscoveredWithin[] = ["1d", "7d", "30d", "90d"];
export const REGISTERED_WITHIN: readonly RegisteredWithin[] = ["7d", "30d", "90d", "1y", "1y+"];
const FILTER_FIELDS: readonly FilterField[] = ["tech", "loc", "page", "link"];

export interface ClientOptions {
  /** API key (`nsk_…`) from https://novumsearch.com/search/account, or the NOVUM_SEARCH_API_KEY environment
   * variable. Without one, calls are anonymous (limits per IP address, newest websites hidden). Pass "" to stay
   * anonymous even when the variable is set. Keep keys out of browser code. */
  apiKey?: string;
  /** Default https://novumsearch.com, or the NOVUM_SEARCH_BASE_URL environment variable. */
  baseUrl?: string;
  /** Per-request timeout in milliseconds (default 30000). */
  timeout?: number;
  /** Retries for rate limits, 5xx and network errors (default 2). */
  maxRetries?: number;
  /** Longest wait (ms) the client accepts before a retry; longer Retry-After values throw (default 60000). */
  maxRetryWait?: number;
  /** Prepended to the User-Agent, e.g. "my-app/1.0". */
  userAgent?: string;
  /** Custom fetch implementation (default: global fetch). */
  fetch?: typeof fetch;
}

type Params = Array<[string, string]>;

function list(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return (Array.isArray(value) ? value : [value]).map(String).filter((v) => v.trim() !== "");
}

/** Maps a search to [path, params]: text-only -> /api/public/search, any filter -> /api/public/search-advanced. */
export function buildSearchRequest(query: string | null | undefined, opts: SearchOptions = {}): [string, Params] {
  const q = (query ?? "").trim();
  const offset = opts.offset ?? 0;
  const limit = opts.limit ?? PAGE_SIZE;
  if (!Number.isInteger(offset) || offset < 0) throw new RangeError("offset must be a non-negative integer");
  if (!Number.isInteger(limit) || limit < 1 || limit > PAGE_SIZE) throw new RangeError(`limit must be between 1 and ${PAGE_SIZE}`);
  if (opts.discoveredWithin !== undefined && !DISCOVERED_WITHIN.includes(opts.discoveredWithin))
    throw new RangeError(`discoveredWithin must be one of ${DISCOVERED_WITHIN.join(", ")}`);
  if (opts.registeredWithin !== undefined && !REGISTERED_WITHIN.includes(opts.registeredWithin))
    throw new RangeError(`registeredWithin must be one of ${REGISTERED_WITHIN.join(", ")}`);
  if (opts.country !== undefined && !/^[A-Za-z]{2}$/.test(opts.country.trim()))
    throw new RangeError("country must be a 2-letter ISO 3166-1 code, e.g. 'de'");
  if (opts.country && opts.city) throw new RangeError("pass either country or city, not both");

  const filters: Params = [];
  if (opts.discoveredWithin) filters.push(["disc", opts.discoveredWithin]);
  if (opts.registeredWithin) filters.push(["age", opts.registeredWithin]);
  if (opts.city) filters.push(["loc", `city:${opts.city.trim()}`]);
  else if (opts.country) filters.push(["loc", `country:${opts.country.trim().toLowerCase()}`]);
  const multi: Array<[string, string | string[] | undefined]> = [
    ["tech", opts.technologies],
    ["tech_x", opts.excludeTechnologies],
    ["page", opts.hasPages],
    ["page_x", opts.excludePages],
    ["link", opts.linksTo],
  ];
  for (const [key, values] of multi) for (const v of list(values)) filters.push([key, v]);

  const page: Params = [
    ["offset", String(offset)],
    ["limit", String(limit)],
  ];
  if (filters.length) {
    if (q && q.length < 3) throw new RangeError("query must have at least 3 characters");
    return ["/api/public/search-advanced", [...(q ? ([["q", q]] as Params) : []), ...filters, ...page]];
  }
  if (q.length < 3) throw new RangeError("query must have at least 3 characters (or pass at least one filter)");
  return ["/api/public/search", [["q", q], ...(opts.anywhere ? ([["anywhere", "1"]] as Params) : []), ...page]];
}

const str = (v: unknown): string | undefined => (typeof v === "string" && v !== "" ? v : undefined);
const strs = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x) => x !== null && x !== "").map(String) : typeof v === "string" && v ? [v] : [];

function toResult(r: Record<string, unknown>): SearchResult {
  const domain = String(r.domain ?? "");
  return {
    domain,
    url: `https://${domain}`,
    name: String(r.name ?? domain),
    summary: String(r.summary ?? ""),
    discoveredAt: str(r.discovered_at) ?? null,
    registeredAt: str(r.registered_at) ?? null,
    similarity: typeof r.similarity === "number" ? r.similarity : null,
  };
}

export function toSearchResponse(body: Record<string, unknown>): SearchResponse {
  const total = body.total as { value?: number; exact?: boolean } | null | undefined;
  const loc = body.location as { type?: string; label?: string; fallback?: boolean } | null | undefined;
  const sim = body.similar as { domain?: string; name?: string; failed?: boolean } | null | undefined;
  const hidden = (body.hidden && typeof body.hidden === "object" ? body.hidden : null) as Record<string, unknown> | null;
  return {
    query: String(body.q ?? ""),
    results: Array.isArray(body.results) ? (body.results as Record<string, unknown>[]).map(toResult) : [],
    offset: Number(body.offset ?? 0),
    nextOffset: typeof body.next_offset === "number" ? body.next_offset : null,
    total: total ? { value: Number(total.value ?? 0), exact: Boolean(total.exact) } : null,
    location: loc ? { type: String(loc.type ?? ""), label: String(loc.label ?? ""), fallback: Boolean(loc.fallback) } : null,
    similar: sim
      ? { domain: String(sim.domain ?? ""), name: String(sim.name ?? sim.domain ?? ""), failed: Boolean(sim.failed) }
      : null,
    filters: strs(body.filters),
    tookMs: typeof body.took_ms === "number" ? body.took_ms : null,
    hidden: hidden
      ? {
          count: Number(hidden.count ?? 0),
          newerThanDays: Number(hidden.newer_than_days ?? 0),
          upgradeUrl: str(hidden.upgrade_url) ?? null,
          message: str(hidden.message) ?? null,
        }
      : null,
    raw: body,
  };
}

export function toWebsite(d: Record<string, unknown>): Website {
  const domain = String(d.domain ?? "");
  return {
    domain,
    url: `https://${domain}`,
    name: String(d.name ?? domain),
    summary: String(d.summary ?? ""),
    title: str(d.title),
    metaDescription: str(d.meta_description),
    productsOrServices: str(d.products_or_services),
    targetCustomers: str(d.target_customers),
    mainCategory: str(d.main_category),
    category: str(d.category),
    primaryNiche: str(d.primary_niche),
    industry: str(d.industry),
    segment: str(d.segment),
    businessType: str(d.business_type),
    types: strs(d.types),
    tags: strs(d.tags),
    lang: str(d.lang),
    country: str(d.geo_country),
    state: str(d.geo_state),
    city: str(d.geo_city),
    technologies: strs(d.technologies),
    links: strs(d.links),
    finalUrl: str(d.final_url),
    screenshotUrl: str(d.screenshot_url) ?? null,
    discoveredAt: str(d.discovered_at) ?? null,
    registeredAt: str(d.registered_at) ?? null,
    analyzedAt: str(d.analyzed_at) ?? null,
    locked: d.locked === true,
    upgradeUrl: str(d.upgrade_url),
    message: str(d.message),
    raw: d,
  };
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(signal.reason);
    });
  });

/** True for https:// URLs and for http:// on the local machine. */
function isSecure(baseUrl: string): boolean {
  try {
    const u = new URL(baseUrl);
    return u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname));
  } catch {
    return false;
  }
}

function env(name: string): string | undefined {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return g.process?.env?.[name] || undefined;
}

/**
 * Client of the Novum Search API. Works without an account; with an API key (`apiKey` or NOVUM_SEARCH_API_KEY)
 * calls use your own limits.
 *
 * ```ts
 * const client = new Novum();
 * const { results } = await client.search("new robotics companies");
 * ```
 */
export class Novum {
  readonly baseUrl: string;
  readonly timeout: number;
  readonly maxRetries: number;
  readonly maxRetryWait: number;
  private readonly userAgent: string;
  private readonly fetchImpl: typeof fetch;
  #apiKey: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.#apiKey = (options.apiKey ?? env("NOVUM_SEARCH_API_KEY") ?? "").trim() || undefined;
    this.baseUrl = (options.baseUrl ?? env("NOVUM_SEARCH_BASE_URL") ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    if (this.#apiKey !== undefined && !isSecure(this.baseUrl))
      throw new NovumError(
        `Refusing to send the API key over an unencrypted connection (${this.baseUrl}): use an https:// base URL (http:// is allowed only for localhost)`,
      );
    this.timeout = options.timeout ?? 30_000;
    this.maxRetries = Math.max(0, options.maxRetries ?? 2);
    this.maxRetryWait = options.maxRetryWait ?? 60_000;
    const ua = `novum-search-js/${VERSION}`;
    this.userAgent = options.userAgent ? `${options.userAgent} ${ua}` : ua;
    const f = options.fetch ?? globalThis.fetch;
    if (!f) throw new NovumError("No fetch implementation found: use Node 18+ or pass options.fetch");
    this.fetchImpl = f;
  }

  /** True when the client sends an API key. */
  get authenticated(): boolean {
    return this.#apiKey !== undefined;
  }

  /** Search newly discovered websites by meaning. One page (at most 10 results). A domain as the query finds
   * websites similar to it. Without a query (filters only) the newest matching websites are listed. */
  async search(query?: string | null, options: SearchOptions = {}): Promise<SearchResponse> {
    const [path, params] = buildSearchRequest(query, options);
    return toSearchResponse(await this.get(path, params, options.signal));
  }

  /** Iterate over results across pages (each page is one request; the API stops at 100). */
  async *searchAll(
    query?: string | null,
    options: Omit<SearchOptions, "offset" | "limit"> & { maxResults?: number } = {},
  ): AsyncGenerator<SearchResult> {
    const { maxResults = 30, ...rest } = options;
    let offset = 0;
    let seen = 0;
    while (seen < maxResults) {
      const page = await this.search(query, { ...rest, offset, limit: Math.min(PAGE_SIZE, maxResults - seen) });
      for (const r of page.results) {
        yield r;
        if (++seen >= maxResults) return;
      }
      if (page.nextOffset === null || page.results.length === 0) return;
      offset = page.nextOffset;
    }
  }

  /** Websites similar to a domain (competitors, alternatives). `similar.failed` = the site could not be read. */
  async similar(domain: string, options: { offset?: number; limit?: number; signal?: AbortSignal } = {}): Promise<SearchResponse> {
    const d = (domain ?? "").trim();
    if (!d.includes(".")) throw new RangeError("domain must look like 'example.com'");
    return this.search(d, options);
  }

  /** What Novum Search knows about one website. Throws NotFoundError when it is not in the index. */
  async website(domain: string, options: { signal?: AbortSignal } = {}): Promise<Website> {
    const d = (domain ?? "").trim().toLowerCase();
    if (!d) throw new RangeError("domain is required");
    return toWebsite(await this.get("/api/public/search-detail", [["domain", d]], options.signal));
  }

  /** Valid values for a filter by prefix: "tech", "loc" ("country:de", "city:Vienna"), "page" or "link". */
  async filterValues(field: FilterField, prefix: string, options: { signal?: AbortSignal } = {}): Promise<FilterValue[]> {
    if (!FILTER_FIELDS.includes(field)) throw new RangeError(`field must be one of ${FILTER_FIELDS.join(", ")}`);
    const body = await this.get("/api/public/search-facet", [["field", field], ["q", prefix ?? ""]], options.signal);
    const values = Array.isArray(body.values) ? (body.values as Record<string, unknown>[]) : [];
    return values.map((v) => ({
      value: String(v.value ?? ""),
      label: String(v.label ?? v.value ?? ""),
      count: typeof v.count === "number" ? v.count : null,
      ...(typeof v.kind === "string" ? { kind: v.kind } : {}),
    }));
  }

  private async get(path: string, params: Params, signal?: AbortSignal): Promise<Record<string, unknown>> {
    const url = `${this.baseUrl}${path}?${new URLSearchParams(params).toString()}`;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.once(url, signal);
      } catch (error) {
        const wait = attempt < this.maxRetries ? this.backoff(attempt, error) : null;
        if (wait === null || signal?.aborted) throw error;
        await sleep(wait, signal);
      }
    }
  }

  private backoff(attempt: number, error: unknown): number | null {
    if (error instanceof RateLimitError) {
      const wait = error.retryAfter !== null ? error.retryAfter * 1000 : 2000 * (attempt + 1);
      return wait <= this.maxRetryWait ? wait : null;
    }
    if (error instanceof ServerError || error instanceof APIConnectionError)
      return Math.min(this.maxRetryWait, 500 * 2 ** attempt) + Math.random() * 250;
    return null;
  }

  private async once(url: string, signal?: AbortSignal): Promise<Record<string, unknown>> {
    const timeout = AbortSignal.timeout(this.timeout);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": this.userAgent,
          ...(this.#apiKey ? { Authorization: `Bearer ${this.#apiKey}` } : {}),
        },
        signal: combined,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      if (timeout.aborted) throw new APITimeoutError(`Request to Novum Search timed out after ${this.timeout} ms`, error);
      throw new APIConnectionError(`Could not reach Novum Search: ${(error as Error)?.message ?? error}`, error);
    }
    const text = await response.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!response.ok) {
      const obj = body && typeof body === "object" ? (body as Record<string, unknown>) : null;
      const message =
        obj && obj.error
          ? String(obj.error)
          : response.status === 429
            ? "Too many requests. Please wait a moment and try again."
            : `HTTP ${response.status} from Novum Search`;
      const header = response.headers.get("retry-after");
      const raw = header ?? (obj?.retry_after as string | number | undefined);
      const retryAfter = raw !== undefined && raw !== null && !Number.isNaN(Number(raw)) ? Math.max(0, Number(raw)) : null;
      throw errorForStatus(response.status, message, body ?? text.slice(0, 500), retryAfter);
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw new NovumError(`Unexpected response from Novum Search (HTTP ${response.status}, not JSON)`);
    return body as Record<string, unknown>;
  }
}
