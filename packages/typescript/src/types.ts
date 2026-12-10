export type DiscoveredWithin = "1d" | "7d" | "30d" | "90d";
export type RegisteredWithin = "7d" | "30d" | "90d" | "1y" | "1y+";
export type FilterField = "tech" | "loc" | "page" | "link";

export interface SearchFilters {
  /** Only websites first seen by Novum Search within this window. */
  discoveredWithin?: DiscoveredWithin;
  /** Domain registered within this window, or "1y+" for older domains. */
  registeredWithin?: RegisteredWithin;
  /** ISO 3166-1 alpha-2 code, e.g. "de". Not together with `city`. */
  country?: string;
  /** English city name, e.g. "Vienna". */
  city?: string;
  /** Exact detected technology names, e.g. ["Shopify"], ["Next.js"]. See `filterValues("tech", ...)`. */
  technologies?: string | string[];
  excludeTechnologies?: string | string[];
  /** Internal paths the website must have, e.g. "pricing", "careers", "blog/*". */
  hasPages?: string | string[];
  excludePages?: string | string[];
  /** Root domains the website links to, e.g. "shopify.com". */
  linksTo?: string | string[];
}

export interface SearchOptions extends SearchFilters {
  /** Result offset for paging (use `nextOffset` of the previous page). */
  offset?: number;
  /** Results per page, 1–10. */
  limit?: number;
  /** Ignore a place named in the query (plain-text search only). */
  anywhere?: boolean;
  signal?: AbortSignal;
}

export interface SearchResult {
  domain: string;
  /** `https://` + domain. */
  url: string;
  name: string;
  /** One-line AI summary of the website. Automated, not verified. */
  summary: string;
  /** When Novum Search first saw the website (ISO 8601). Not a confirmed launch date. */
  discoveredAt: string | null;
  /** Registration date of the domain (RDAP), when known (ISO 8601). */
  registeredAt: string | null;
  similarity: number | null;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  offset: number;
  /** Offset of the next page, or null on the last page. */
  nextOffset: number | null;
  /** How many websites match; `exact: false` means an estimate. */
  total: { value: number; exact: boolean } | null;
  /** A place detected in the query; `fallback: true` = nothing there, results are from everywhere. */
  location: { type: string; label: string; fallback: boolean } | null;
  /** Set when the query was a domain; `failed: true` = the website could not be read. */
  similar: { domain: string; name: string; failed: boolean } | null;
  /** Labels of the filters that were applied. */
  filters: string[];
  tookMs: number | null;
  /** How many websites discovered in the last `newerThanDays` days were left out of this answer; null when none were. */
  hidden: Hidden | null;
  /** The untouched API response. */
  raw: Record<string, unknown>;
}

export interface Hidden {
  count: number;
  newerThanDays: number;
  upgradeUrl: string | null;
  message: string | null;
}

export interface Website {
  domain: string;
  url: string;
  name: string;
  summary: string;
  title?: string;
  metaDescription?: string;
  productsOrServices?: string;
  targetCustomers?: string;
  mainCategory?: string;
  category?: string;
  primaryNiche?: string;
  industry?: string;
  segment?: string;
  businessType?: string;
  types: string[];
  tags: string[];
  lang?: string;
  country?: string;
  state?: string;
  city?: string;
  technologies: string[];
  /** Labels of notable links found on the site ("Privacy policy", "Online booking"...). */
  links: string[];
  finalUrl?: string;
  screenshotUrl?: string | null;
  discoveredAt: string | null;
  registeredAt: string | null;
  analyzedAt: string | null;
  /** True: discovered in the last 30 days and left out for your access (only domain, name, discoveredAt). */
  locked: boolean;
  upgradeUrl?: string;
  message?: string;
  raw: Record<string, unknown>;
}

export interface FilterValue {
  value: string;
  label: string;
  count: number | null;
  kind?: string;
}
