#!/usr/bin/env node
// skills/ is the source of truth; the plugin folders carry copies (plugins are installed as self-contained folders).
// Fails when a copy differs. Fix with: node scripts/check-skills-sync.mjs --write
import { cpSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const skills = readdirSync(join(root, "skills"));
let bad = 0;
for (const plugin of ["plugins/claude", "plugins/openai"]) {
  for (const s of skills) {
    const src = join(root, "skills", s, "SKILL.md");
    const dst = join(root, plugin, "skills", s, "SKILL.md");
    if (process.argv.includes("--write")) {
      cpSync(join(root, "skills", s), join(root, plugin, "skills", s), { recursive: true });
      continue;
    }
    let same = false;
    try {
      same = readFileSync(src, "utf8") === readFileSync(dst, "utf8");
    } catch {}
    if (!same) {
      console.error(`${plugin}/skills/${s}/SKILL.md differs from skills/${s}/SKILL.md`);
      bad++;
    }
  }
}
if (bad) process.exit(1);
console.log("skills in sync");
