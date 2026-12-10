import { Novum } from "novum-search";
import { describe, expect, it } from "vitest";
import { failureText, findSimilarWebsites, getWebsite, normalizeDomain, planNote, searchNewWebsites, ToolFailure } from "../src/tools.js";

const SEARCH = {
  q: "robotics",
  results: [{ domain: "a.com", name: "A", summary: "s", discovered_at: "2026-12-01T00:00:00+00:00", registered_at: null, similarity: 0.6 }],
  offset: 0, location: null, total: { value: 1, exact: true }, similar: null, next_offset: null, took_ms: 1,
};

function client(...bodies: Array<[number, unknown]>) {
  const calls: URL[] = [];
  const fetch = (async (input: RequestInfo | URL) => {
    calls.push(new URL(String(input)));
    const [status, body] = bodies.length > 1 ? bodies.shift()! : bodies[0];
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as typeof globalThis.fetch;
  return { client: new Novum({ fetch, maxRetries: 0 }), calls };
}

describe("tools", () => {
  it("search maps filters and output", async () => {
    const c = client([200, { ...SEARCH, filters: ["in Germany"] }]);
    const out = await searchNewWebsites(c.client, { query: "robotics", discovered_within: "7d", country: "DE" });
    expect(c.calls[0].pathname).toBe("/api/public/search-advanced");
    expect(c.calls[0].searchParams.get("loc")).toBe("country:de");
    expect(out.results[0]).toEqual({ domain: "a.com", url: "https://a.com", name: "A", summary: "s", discovered_at: "2026-12-01T00:00:00+00:00", registered_at: null, similarity: 0.6 });
    expect(out.filters).toEqual(["in Germany"]);
  });

  it("city wins over country", async () => {
    const c = client([200, SEARCH]);
    await searchNewWebsites(c.client, { query: "bakery", city: "Vienna", country: "at" });
    expect(c.calls[0].searchParams.get("loc")).toBe("city:Vienna");
  });

  it("similar normalizes URLs and reports unreadable sites", async () => {
    const ok = client([200, { ...SEARCH, similar: { domain: "linear.app", name: "Linear", failed: false } }]);
    const out = await findSimilarWebsites(ok.client, { domain: "https://www.Linear.app/pricing" });
    expect(ok.calls[0].searchParams.get("q")).toBe("linear.app");
    expect(out.similar_to).toEqual({ domain: "linear.app", name: "Linear", readable: true });
    const bad = client([200, { ...SEARCH, results: [], similar: { domain: "x.com", name: "x.com", failed: true } }]);
    await expect(findSimilarWebsites(bad.client, { domain: "x.com" })).rejects.toBeInstanceOf(ToolFailure);
  });

  it("get_website returns API fields and a helpful 404", async () => {
    const ok = client([200, { domain: "a.com", name: "A", summary: "s", technologies: ["Next.js"], screenshot_url: null }]);
    const site = await getWebsite(ok.client, { domain: "a.com" });
    expect(site).toMatchObject({ url: "https://a.com", domain: "a.com", technologies: ["Next.js"] });
    expect(site).not.toHaveProperty("screenshot_url");
    const missing = client([404, { error: "Not found" }]);
    const err = await getWebsite(missing.client, { domain: "nope.example" }).catch((e) => e);
    expect(err).toBeInstanceOf(ToolFailure);
    expect(failureText(err)).toMatch(/not in the Novum Search index/);
  });

  it("rate limits read well", async () => {
    const c = client([429, { error: "Too many", retry_after: 3600 }]);
    const err = await searchNewWebsites(c.client, { query: "robotics" }).catch((e) => e);
    expect(failureText(err)).toMatch(/Rate limit reached/);
  });

  it("rejects non-domains", () => {
    expect(() => normalizeDomain("not a domain")).toThrow(ToolFailure);
    expect(normalizeDomain("HTTP://Sub.Example.co.uk:8080/x")).toBe("sub.example.co.uk");
  });

  it("passes hidden through and explains auth / quota errors", async () => {
    const hidden = { count: 3, newer_than_days: 30, upgrade_url: "https://novumsearch.com/search/account", message: "3 newer websites are not shown." };
    let c = client([200, { ...SEARCH, hidden }]);
    const out = await searchNewWebsites(c.client, { query: "robotics" });
    expect(out.hidden).toEqual(hidden);
    expect(planNote(out)).toBe("3 newer websites are not shown.");
    expect(planNote({ ...out, hidden: null })).toBeNull();
    expect(planNote({ domain: "x.ai", locked: true, message: "Discovered recently" })).toBe("Discovered recently");

    c = client([401, { error: "Invalid API key" }]);
    const auth = await searchNewWebsites(c.client, { query: "robotics" }).catch((e) => e);
    expect(failureText(auth)).toContain("NOVUM_SEARCH_API_KEY");
    c = client([402, { error: "Monthly limit reached (100 of 100)." }]);
    const quota = await searchNewWebsites(c.client, { query: "robotics" }).catch((e) => e);
    expect(failureText(quota)).toBe("Monthly limit reached (100 of 100).");
  });
});
