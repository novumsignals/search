import { describe, expect, it } from "vitest";
import { EXIT, run } from "../src/cli.js";
import { Novum } from "../src/index.js";
import { SEARCH, json, mockFetch } from "./helpers.js";

async function cli(args: string[], ...handlers: Parameters<typeof mockFetch>) {
  const m = mockFetch(...(handlers.length ? handlers : [json(SEARCH)]));
  const out: string[] = [];
  const err: string[] = [];
  const code = await run(args, { out: (s) => out.push(s), err: (s) => err.push(s), isTTY: false, env: {} }, new Novum({ fetch: m.fetch, maxRetries: 0 }));
  return { code, out: out.join("\n"), err: err.join("\n"), calls: m.calls };
}

describe("cli", () => {
  it("prints readable text", async () => {
    const r = await cli(["new", "robotics", "companies"]);
    expect(r.code).toBe(EXIT.OK);
    expect(r.calls[0].searchParams.get("q")).toBe("new robotics companies");
    expect(r.out).toContain("1. Orbita Robotics — orbita-robotics.de");
    expect(r.out).toContain("https://orbita-robotics.de · discovered 2026-12-05 · registered 2026-11-20");
    expect(r.err).toContain("about 5,500 results");
    expect(r.out).not.toContain("\x1b[");
  });

  it("--json prints only JSON on stdout", async () => {
    const r = await cli(["robots", "--json", "--limit", "2"]);
    const body = JSON.parse(r.out);
    expect(body.query).toBe("robots");
    expect(body.results).toHaveLength(2);
    expect(body.results[0].url).toBe("https://orbita-robotics.de");
    expect(r.err).toBe("");
  });

  it("--csv escapes quotes and commas", async () => {
    const r = await cli(["robots", "--csv"]);
    const lines = r.out.split("\n");
    expect(lines[0]).toBe("domain,url,name,summary,discovered_at,registered_at,similarity");
    expect(lines[2]).toContain('"Pure, Robotics","Robot ""fleet"" software."');
  });

  it("--md escapes pipes", async () => {
    const r = await cli(["robots", "--md"]);
    expect(r.out).toContain("| [Orbita Robotics](https://orbita-robotics.de) | Autonomous inspection robots, for \\| pipes. | 2026-12-05 |");
  });

  it("--limit above 10 pages through the API", async () => {
    const page2 = { ...SEARCH, offset: 2, next_offset: null, results: [{ ...SEARCH.results[0], domain: "third.com" }] };
    const r = await cli(["robots", "--limit", "25", "--jsonl"], json(SEARCH), json(page2));
    expect(r.out.split("\n")).toHaveLength(3);
    expect(r.calls.map((u) => u.searchParams.get("offset"))).toEqual(["0", "2"]);
  });

  it("maps filters", async () => {
    const r = await cli(["--discovered", "1d", "--country", "de", "--tech", "Shopify", "--tech", "Klaviyo", "--json"]);
    const u = r.calls[0];
    expect(u.pathname).toBe("/api/public/search-advanced");
    expect(u.searchParams.get("disc")).toBe("1d");
    expect(u.searchParams.getAll("tech")).toEqual(["Shopify", "Klaviyo"]);
    expect(u.searchParams.get("q")).toBeNull();
  });

  it("returns exit codes", async () => {
    expect((await cli([])).code).toBe(EXIT.USAGE);
    expect((await cli(["robots", "--json", "--csv"])).code).toBe(EXIT.USAGE);
    expect((await cli(["robots", "--limit", "500"])).code).toBe(EXIT.USAGE);
    expect((await cli(["robots", "--discovered", "2d"])).code).toBe(EXIT.USAGE);
    expect((await cli(["robots"], json({ ...SEARCH, results: [], next_offset: null }))).code).toBe(EXIT.NO_RESULTS);
    expect((await cli(["robots"], json({ error: "Too many" }, 429, { "retry-after": "30" }))).code).toBe(EXIT.RATE_LIMIT);
    expect((await cli(["robots"], json({ error: "boom" }, 503))).code).toBe(EXIT.UNAVAILABLE);
    expect((await cli(["--website", "nope.example"], json({ error: "Not found" }, 404))).code).toBe(EXIT.NO_RESULTS);
    expect((await cli(["--help"])).code).toBe(EXIT.OK);
  });

  it("--similar and --website", async () => {
    const s = await cli(["--similar", "linear.app", "--json"], json({ ...SEARCH, similar: { domain: "linear.app", name: "Linear", failed: false } }));
    expect(s.calls[0].searchParams.get("q")).toBe("linear.app");
    expect(JSON.parse(s.out).similar.domain).toBe("linear.app");
    const w = await cli(["--website", "linear.app"], json({ domain: "linear.app", name: "Linear", summary: "Issue tracking.", technologies: ["Next.js"] }));
    expect(w.out).toContain("Linear — linear.app");
    expect(w.out).toContain("Next.js");
  });

  it("reports hidden websites and maps auth / quota exit codes", async () => {
    const hidden = { count: 4, newer_than_days: 30, upgrade_url: "https://novumsearch.com/search/account", message: null };
    let r = await cli(["robots"], json({ ...SEARCH, hidden }));
    expect(r.code).toBe(EXIT.OK);
    expect(r.err).toContain("4 newer websites (last 30 days) were left out. https://novumsearch.com/search/account");
    r = await cli(["robots", "--json"], json({ ...SEARCH, hidden }));
    expect(JSON.parse(r.out).hidden.count).toBe(4);
    r = await cli(["robots"], json({ error: "Invalid API key" }, 401));
    expect(r.code).toBe(EXIT.AUTH);
    r = await cli(["robots"], json({ error: "Monthly limit reached" }, 402));
    expect(r.code).toBe(EXIT.QUOTA);
    expect(r.err).toContain("Monthly limit reached");
  });

  it("takes the key from --api-key or NOVUM_SEARCH_API_KEY", async () => {
    const seen: Array<string | null> = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get("authorization"));
      return json(SEARCH)();
    }) as typeof fetch;
    const io = (env: Record<string, string>) => ({ out: () => {}, err: () => {}, isTTY: false, env });
    try {
      await run(["robots", "-n", "2", "--api-key", "nsk_flag"], io({}));
      await run(["robots", "-n", "2"], io({ NOVUM_SEARCH_API_KEY: "nsk_env" }));
      await run(["robots", "-n", "2", "--no-api-key"], io({ NOVUM_SEARCH_API_KEY: "nsk_env" }));
      expect(await run(["robots", "--api-key", "x", "--no-api-key"], io({}))).toBe(EXIT.USAGE);
    } finally {
      globalThis.fetch = original;
    }
    expect(seen).toEqual(["Bearer nsk_flag", "Bearer nsk_env", null]);
  });
});

describe("untrusted website text in output", () => {
  const EVIL = {
    ...SEARCH,
    results: [
      {
        domain: "evil.example",
        name: "=HYPERLINK(\"https://x.example\",\"click\") \x1b]8;;https://x.example\x07link\x1b]8;;\x07",
        summary: "\x1b[2J\x1b[31mred](javascript:alert(1)) ![t](https://x.example/p.png) <img src=x>",
        discovered_at: null,
        registered_at: null,
        similarity: null,
      },
    ],
  };

  it("text output strips terminal escape sequences", async () => {
    const r = await cli(["robots"], json(EVIL));
    expect(r.out).not.toMatch(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/);
  });

  it("--csv neutralises spreadsheet formulas", async () => {
    const r = await cli(["robots", "--csv"], json(EVIL));
    const row = r.out.split("\n")[1];
    expect(row).toContain(`"'=HYPERLINK(`);
    expect(row).not.toMatch(/[\x00-\x08\x0b-\x1f]/);
  });

  it("--md escapes links, images and HTML", async () => {
    const r = await cli(["robots", "--md"], json(EVIL));
    const row = r.out.split("\n")[2];
    expect(row.startsWith("| [")).toBe(true);
    expect(row).toContain("](https://evil.example) |");
    expect(row).not.toMatch(/(?<!\\)!\[/);
    expect(row).not.toMatch(/(?<!\\)\]\(javascript/);
    expect(row).not.toMatch(/(?<!\\)<img/);
  });
});
