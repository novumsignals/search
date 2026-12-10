#!/usr/bin/env node
// Relative links in Markdown files must point to existing files; code fences must be closed.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const skip = new Set(["node_modules", ".git", "dist", ".venv", ".private"]);
const files = [];
(function walk(dir) {
  for (const e of readdirSync(dir)) {
    if (skip.has(e)) continue;
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith(".md")) files.push(p);
  }
})(root);

let bad = 0;
for (const f of files) {
  const text = readFileSync(f, "utf8");
  if ((text.match(/^```/gm) ?? []).length % 2) {
    console.error(`${relative(root, f)}: unclosed code fence`);
    bad++;
  }
  const prose = text.replace(/^```[\s\S]*?^```/gm, "");
  for (const m of prose.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)) {
    const target = (m[1] ?? m[2]).split("#")[0];
    if (!target || /^(https?:|mailto:|vscode:|cursor:)/.test(target)) continue;
    if (!existsSync(resolve(dirname(f), target))) {
      console.error(`${relative(root, f)}: broken link ${target}`);
      bad++;
    }
  }
}
if (bad) process.exit(1);
console.log(`docs ok (${files.length} files)`);
