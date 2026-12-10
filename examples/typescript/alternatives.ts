// New alternatives to an existing product: similar websites + a description search limited to the last 90 days.
//   npm install novum-search
//   npx tsx alternatives.ts linear.app "issue tracking for small software teams"
import { Novum } from "novum-search";

const [domain = "linear.app", description = "issue tracking for small software teams"] = process.argv.slice(2);
const client = new Novum();

const similar = await client.similar(domain);
const recent = await client.search(description, { discoveredWithin: "90d" });

const byDomain = new Map([...similar.results, ...recent.results].filter((r) => r.domain !== domain).map((r) => [r.domain, r]));
for (const r of byDomain.values()) {
  console.log(`${r.discoveredAt?.slice(0, 10) ?? "          "}  ${r.url.padEnd(36)} ${r.summary.slice(0, 90)}`);
}
