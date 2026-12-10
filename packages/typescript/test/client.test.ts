import { describe, expect, it } from "vitest";
import {
  APIConnectionError,
  AuthenticationError,
  BadRequestError,
  buildSearchRequest,
  NotFoundError,
  Novum,
  QuotaExceededError,
  RateLimitError,
  ServerError,
  VERSION,
} from "../src/index.js";
import { SEARCH, html, json, mockFetch } from "./helpers.js";

const client = (m: ReturnType<typeof mockFetch>, opts = {}) => new Novum({ fetch: m.fetch, maxRetryWait: 10, ...opts });

describe("search", () => {
  it("calls the plain search endpoint and maps the response", async () => {
    const m = mockFetch(json(SEARCH));
    const res = await client(m).search("new robotics companies");
    const url = m.calls[0];
    expect(url.origin + url.pathname).toBe("https://novumsearch.com/api/public/search");
    expect(url.searchParams.get("q")).toBe("new robotics companies");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(res.results[0]).toEqual({
      domain: "orbita-robotics.de",
      url: "https://orbita-robotics.de",
      name: "Orbita Robotics",
      summary: "Autonomous inspection robots, for | pipes.",
      discoveredAt: "2026-12-05T02:56:49.315000+00:00",
      registeredAt: "2026-11-20T10:00:00+00:00",
      similarity: 0.547,
    });
    expect(res.nextOffset).toBe(2);
    expect(res.total).toEqual({ value: 5500, exact: false });
  });

  it("sends a versioned User-Agent", async () => {
    let ua = "";
    const m = mockFetch((_u, init) => {
      ua = new Headers(init?.headers).get("user-agent") ?? "";
      return json(SEARCH)();
    });
    await client(m, { userAgent: "my-app/1.0" }).search("robots");
    expect(ua).toBe(`my-app/1.0 novum-search-js/${VERSION}`);
  });

  it("uses the advanced endpoint for filters", async () => {
    const m = mockFetch(json({ ...SEARCH, filters: ["discovered in the last 7 days", "in Germany"] }));
    const res = await client(m).search("robotics", { discoveredWithin: "7d", country: "DE", technologies: ["Next.js", "Stripe"] });
    const url = m.calls[0];
    expect(url.pathname).toBe("/api/public/search-advanced");
    expect(url.searchParams.getAll("tech")).toEqual(["Next.js", "Stripe"]);
    expect(url.searchParams.get("disc")).toBe("7d");
    expect(url.searchParams.get("loc")).toBe("country:de");
    expect(res.filters).toEqual(["discovered in the last 7 days", "in Germany"]);
  });

  it("lists without a query when a filter is given", () => {
    const [path, params] = buildSearchRequest(null, { discoveredWithin: "1d", city: "Vienna" });
    expect(path).toBe("/api/public/search-advanced");
    expect(params).toContainEqual(["loc", "city:Vienna"]);
    expect(params.find(([k]) => k === "q")).toBeUndefined();
  });

  it.each([
    ["ab", {}],
    ["robots", { limit: 11 }],
    ["robots", { discoveredWithin: "2d" }],
    ["robots", { country: "Germany" }],
    ["robots", { offset: -1 }],
    ["robots", { country: "de", city: "Berlin" }],
    [null, {}],
  ])("rejects invalid input %s %o", (q, opts) => {
    expect(() => buildSearchRequest(q as string | null, opts as never)).toThrow(RangeError);
  });

  it("pages with searchAll", async () => {
    const page2 = { ...SEARCH, offset: 2, next_offset: null, results: [{ ...SEARCH.results[0], domain: "third.com" }] };
    const m = mockFetch(json(SEARCH), json(page2));
    const domains: string[] = [];
    for await (const r of client(m).searchAll("robots", { maxResults: 50 })) domains.push(r.domain);
    expect(domains).toEqual(["orbita-robotics.de", "purerobotics.ai", "third.com"]);
    expect(m.calls[1].searchParams.get("offset")).toBe("2");
  });
});

describe("similar, website, filterValues", () => {
  it("maps similar and website", async () => {
    const m = mockFetch(
      json({ ...SEARCH, similar: { domain: "linear.app", name: "Linear", failed: false } }),
      json({ domain: "linear.app", name: "Linear", summary: "x", technologies: ["Next.js"], geo_country: "United States", links: ["Terms"] }),
    );
    const c = client(m);
    expect((await c.similar("linear.app")).similar).toEqual({ domain: "linear.app", name: "Linear", failed: false });
    const w = await c.website("Linear.app");
    expect(m.calls[1].searchParams.get("domain")).toBe("linear.app");
    expect(w.technologies).toEqual(["Next.js"]);
    expect(w.country).toBe("United States");
    await expect(c.similar("nodot")).rejects.toThrow(RangeError);
  });

  it("lists filter values", async () => {
    const m = mockFetch(json({ values: [{ value: "Next.js", label: "Next.js", count: 218167 }] }));
    expect(await client(m).filterValues("tech", "next")).toEqual([{ value: "Next.js", label: "Next.js", count: 218167 }]);
  });
});

describe("errors and retries", () => {
  it("maps 400 and 404", async () => {
    await expect(client(mockFetch(json({ error: "Type at least 3 characters" }, 400))).search("robots")).rejects.toBeInstanceOf(BadRequestError);
    await expect(client(mockFetch(json({ error: "Not found" }, 404))).website("nope.example")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("retries 429 with Retry-After, then throws RateLimitError", async () => {
    const m = mockFetch(json({ error: "Too many", retry_after: 0 }, 429, { "retry-after": "0" }));
    const err = await client(m, { maxRetries: 2 }).search("robots").catch((e) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err.retryAfter).toBe(0);
    expect(m.calls.length).toBe(3);
  });

  it("does not wait for a long Retry-After", async () => {
    const m = mockFetch(json({ error: "Too many" }, 429, { "retry-after": "3600" }), json(SEARCH));
    await expect(client(m).search("robots")).rejects.toBeInstanceOf(RateLimitError);
    expect(m.calls.length).toBe(1);
  });

  it("handles an HTML 429 from the proxy", async () => {
    const err = await client(mockFetch(html(429)), { maxRetries: 0 }).search("robots").catch((e) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err.message).toMatch(/Too many requests/);
  });

  it("retries a 5xx then succeeds; throws ServerError when it persists", async () => {
    const ok = await client(mockFetch(html(502), json(SEARCH))).search("robots");
    expect(ok.results.length).toBe(2);
    await expect(client(mockFetch(html(503)), { maxRetries: 1 }).search("robots")).rejects.toBeInstanceOf(ServerError);
  });

  it("wraps network errors", async () => {
    const m = mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    await expect(client(m, { maxRetries: 0 }).search("robots")).rejects.toBeInstanceOf(APIConnectionError);
  });
});

describe("api key", () => {
  const auth = (init?: RequestInit) => new Headers(init?.headers).get("authorization");

  it("sends no Authorization without a key", async () => {
    let seen: string | null = "unset";
    const m = mockFetch((_u, init) => ((seen = auth(init)), json(SEARCH)()));
    const c = new Novum({ fetch: m.fetch, apiKey: "" });
    await c.search("robots");
    expect(seen).toBeNull();
    expect(c.authenticated).toBe(false);
  });

  it("sends the key as a bearer token and keeps it private", async () => {
    let seen: string | null = null;
    const m = mockFetch((_u, init) => ((seen = auth(init)), json(SEARCH)()));
    const c = new Novum({ fetch: m.fetch, apiKey: "nsk_arg" });
    await c.search("robots");
    expect(seen).toBe("Bearer nsk_arg");
    expect(c.authenticated).toBe(true);
    expect(JSON.stringify(c)).not.toContain("nsk_arg");
    expect(Object.values(c).join(" ")).not.toContain("nsk_arg");
  });

  it("reads NOVUM_SEARCH_API_KEY", async () => {
    const before = process.env.NOVUM_SEARCH_API_KEY;
    process.env.NOVUM_SEARCH_API_KEY = "nsk_env";
    try {
      let seen: string | null = null;
      const m = mockFetch((_u, init) => ((seen = auth(init)), json(SEARCH)()));
      await new Novum({ fetch: m.fetch }).search("robots");
      expect(seen).toBe("Bearer nsk_env");
    } finally {
      if (before === undefined) delete process.env.NOVUM_SEARCH_API_KEY;
      else process.env.NOVUM_SEARCH_API_KEY = before;
    }
  });

  it("401 and 402 are typed and not retried", async () => {
    let m = mockFetch(json({ error: "Invalid API key" }, 401));
    await expect(client(m, { apiKey: "nsk_bad" }).search("robots")).rejects.toBeInstanceOf(AuthenticationError);
    expect(m.calls).toHaveLength(1);

    const body = {
      error: "Monthly limit reached",
      code: "quota_exceeded",
      quota: { used: 100, limit: 100, remaining: 0, resets_at: "2027-01-01T00:00:00+00:00" },
      upgrade_url: "https://novumsearch.com/search/account",
    };
    m = mockFetch(json(body, 402));
    const error = await client(m, { apiKey: "nsk_x" }).search("robots").catch((e) => e);
    expect(error).toBeInstanceOf(QuotaExceededError);
    expect(error.quota.limit).toBe(100);
    expect(error.upgradeUrl).toBe("https://novumsearch.com/search/account");
    expect(m.calls).toHaveLength(1);
  });
});

describe("left-out websites in responses", () => {
  it("maps hidden and locked", async () => {
    const hidden = { count: 7, newer_than_days: 30, upgrade_url: "https://novumsearch.com/search/account", message: "7 newer" };
    let m = mockFetch(json({ ...SEARCH, hidden }));
    const res = await client(m).search("robots");
    expect(res.hidden).toEqual({ count: 7, newerThanDays: 30, upgradeUrl: "https://novumsearch.com/search/account", message: "7 newer" });

    m = mockFetch(json(SEARCH));
    expect((await client(m).search("robots")).hidden).toBeNull();

    m = mockFetch(json({ domain: "new.ai", name: "New", discovered_at: "2026-12-09T00:00:00+00:00", locked: true, message: "Discovered recently" }));
    const site = await client(m).website("new.ai");
    expect(site.locked).toBe(true);
    expect(site.message).toBe("Discovered recently");
  });
});

describe("api key transport", () => {
  it("refuses to send a key over plain http, except to localhost", () => {
    expect(() => new Novum({ apiKey: "nsk_x", baseUrl: "http://novumsearch.com" })).toThrow(/unencrypted/);
    expect(() => new Novum({ apiKey: "nsk_x", baseUrl: "not a url" })).toThrow(/unencrypted/);
    expect(new Novum({ apiKey: "nsk_x", baseUrl: "http://localhost:8080" }).authenticated).toBe(true);
    expect(new Novum({ apiKey: "nsk_x", baseUrl: "http://127.0.0.1:8080" }).authenticated).toBe(true);
    expect(new Novum({ apiKey: "", baseUrl: "http://novumsearch.com" }).authenticated).toBe(false);
  });
});
