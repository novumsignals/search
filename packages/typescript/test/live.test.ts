import { describe, expect, it } from "vitest";
import { NotFoundError, Novum } from "../src/index.js";

const live = process.env.NOVUM_SEARCH_LIVE === "1";

describe.skipIf(!live)("live API", () => {
  const client = new Novum();
  it("searches", async () => {
    const res = await client.search("AI coding tools");
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results[0].discoveredAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
  });
  it("filters and fetches details", async () => {
    const res = await client.search("robotics", { discoveredWithin: "90d" });
    expect(res.filters).toContain("discovered in the last 90 days");
    const w = await client.website(res.results[0].domain);
    expect(w.domain).toBe(res.results[0].domain);
    await expect(client.website("this-domain-does-not-exist-novum.example")).rejects.toBeInstanceOf(NotFoundError);
  });
});
