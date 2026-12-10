import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const BIN = fileURLToPath(new URL("../dist/bin.js", import.meta.url));

/** Sends JSON-RPC lines to the built stdio server, collects responses by id. */
async function session(messages: object[], waitFor: number, live = false): Promise<Map<unknown, any>> {
  const env = live ? { ...process.env } : { ...process.env, NOVUM_SEARCH_BASE_URL: "http://127.0.0.1:9" };
  const child = spawn(process.execPath, [BIN], { stdio: ["pipe", "pipe", "pipe"], env });
  const responses = new Map<unknown, any>();
  let buffer = "";
  const done = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout; got ${[...responses.keys()]}`)), 10_000);
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      let i;
      while ((i = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, i).trim();
        buffer = buffer.slice(i + 1);
        if (!line) continue;
        const msg = JSON.parse(line);
        if ("id" in msg) responses.set(msg.id, msg);
        if (responses.size >= waitFor) {
          clearTimeout(timer);
          resolve();
        }
      }
    });
  });
  for (const m of messages) child.stdin.write(`${JSON.stringify(m)}\n`);
  try {
    await done;
  } finally {
    child.kill();
  }
  return responses;
}

describe.skipIf(!existsSync(BIN))("stdio server (built)", () => {
  it("serves a legacy (initialize) client", async () => {
    const r = await session(
      [
        { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
        { jsonrpc: "2.0", method: "notifications/initialized" },
        { jsonrpc: "2.0", id: 2, method: "tools/list" },
        { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_website", arguments: { domain: "not a domain" } } },
      ],
      3,
    );
    expect(r.get(1).result.serverInfo.name).toBe("novum-search");
    const tools = r.get(2).result.tools;
    expect(tools.map((t: any) => t.name)).toEqual(["search_new_websites", "find_similar_websites", "get_website"]);
    for (const t of tools) {
      expect(t.annotations.readOnlyHint).toBe(true);
      expect(t.annotations.destructiveHint).toBe(false);
      expect(t.title).toBeTruthy();
      expect(t.inputSchema.type).toBe("object");
    }
    expect(tools[0].inputSchema.required).toEqual(["query"]);
    expect(r.get(3).result.isError).toBe(true);
    expect(r.get(3).result.content[0].text).toMatch(/Not a domain/);
  });

  it("serves a 2026-07-28 client (server/discover)", async () => {
    const meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
    const r = await session(
      [
        { jsonrpc: "2.0", id: "d", method: "server/discover", params: { _meta: meta } },
        { jsonrpc: "2.0", id: "l", method: "tools/list", params: { _meta: meta } },
      ],
      2,
    );
    const d = r.get("d");
    expect(d.error).toBeUndefined();
    expect(d.result.supportedVersions).toContain("2026-07-28");
    expect(r.get("l").result.tools).toHaveLength(3);
  });

  it.skipIf(process.env.NOVUM_SEARCH_LIVE !== "1")("calls the real API (NOVUM_SEARCH_LIVE=1)", async () => {
    const r = await session(
      [
        { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
        { jsonrpc: "2.0", method: "notifications/initialized" },
        { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "search_new_websites", arguments: { query: "new developer tools", discovered_within: "30d" } } },
      ],
      2,
      true,
    );
    const res = r.get(2).result;
    expect(res.isError).toBeFalsy();
    expect(res.structuredContent.filters).toContain("discovered in the last 30 days");
    expect(res.structuredContent.results.length).toBeGreaterThan(0);
    console.log(res.structuredContent.results.slice(0, 5).map((x: any) => `${x.domain} ${x.discovered_at?.slice(0, 10)} ${x.summary.slice(0, 60)}`).join("\n"));
  });
});
