#!/usr/bin/env node
// Validates plugins/openai against the limits documented at
// https://developers.openai.com/plugins/deploy/submission (checked 2026-12-08). With --zip, also writes the
// upload package to dist/novum-search-openai-plugin.zip. Exits 1 on any error.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..", "plugins", "openai");
const errors = [];
const warnings = [];
const need = (cond, msg) => cond || errors.push(msg);

const manifest = JSON.parse(readFileSync(join(root, ".codex-plugin", "plugin.json"), "utf8"));
const mcp = JSON.parse(readFileSync(join(root, ".mcp.json"), "utf8"));
const i = manifest.interface ?? {};
const len = (v, max, name, required = true) => {
  if (v === undefined || v === "") return need(!required, `${name} is required`);
  need(typeof v === "string" && v.length <= max, `${name} must be a string of at most ${max} characters (has ${v?.length})`);
};

need(/^[a-z0-9-]+$/.test(manifest.name ?? ""), "name must be kebab-case");
need(/^\d+\.\d+\.\d+/.test(manifest.version ?? ""), "version must be semver");
len(i.displayName, 30, "interface.displayName");
len(i.shortDescription, 30, "interface.shortDescription");
len(i.longDescription, 4000, "interface.longDescription");
len(i.developerName, 80, "interface.developerName");
len(i.category, 80, "interface.category");
need(Array.isArray(i.capabilities) && i.capabilities.length <= 20 && i.capabilities.every((c) => c.length <= 120), "interface.capabilities: at most 20 labels of 120 characters");
for (const k of ["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"]) {
  need(typeof i[k] === "string" && /^https:\/\/[^@\s]+$/.test(i[k]) && i[k].length <= 1024, `interface.${k} must be an HTTPS URL`);
}
const hosts = new Set(["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"].map((k) => new URL(i[k]).hostname));
if (hosts.size > 1) warnings.push(`listing URLs use several hosts (${[...hosts].join(", ")}); they must identify the same publisher`);
const prompts = Array.isArray(i.defaultPrompt) ? i.defaultPrompt : [i.defaultPrompt].filter(Boolean);
need(prompts.length <= 3 && prompts.every((p) => p.length <= 128 && !p.includes("@")), "defaultPrompt: at most 3 prompts of 128 characters, no @mentions");
need(new Set(prompts).size === prompts.length, "defaultPrompt entries must be unique");
for (const k of ["brandColor", "brandColorDark"]) if (i[k]) need(/^#[0-9A-Fa-f]{6}$/.test(i[k]), `${k} must be #RRGGBB`);
for (const k of ["logo", "composerIcon"]) {
  need(typeof i[k] === "string" && i[k].startsWith("./"), `interface.${k} must be a ./ path`);
  const p = join(root, i[k] ?? "");
  if (!existsSync(p)) errors.push(`${i[k]} does not exist`);
  else {
    need(statSync(p).size <= 5 * 1024 * 1024, `${i[k]} must be at most 5 MiB`);
    const png = readFileSync(p);
    if (png.subarray(1, 4).toString() === "PNG") {
      const w = png.readUInt32BE(16);
      const h = png.readUInt32BE(20);
      need(w === h && w >= 48 && w <= 4096, `${i[k]} must be square, 48-4096 px (is ${w}x${h})`);
    }
  }
}
for (const bad of ["displayName", "shortDescription"]) {
  if (/\b(mcp|plugin)\b/i.test(i[bad] ?? "")) errors.push(`${bad} must not contain "MCP" or "Plugin"`);
}

const servers = Object.entries(mcp.mcpServers ?? {});
need(servers.length === 1, "exactly one MCP server per plugin");
for (const [name, s] of servers) {
  need(/^https:\/\//.test(s.url ?? ""), `${name}: url must be HTTPS`);
  need(!s.headers || Object.keys(s.headers).length === 0, `${name}: public submissions do not support headers`);
  need(["none", "oauth", "mixed"].includes(s.extensions?.["com.openai"]?.auth?.type), `${name}: extensions.com.openai.auth.type required`);
}

const oa = manifest.extensions?.["com.openai"] ?? {};
const tc = oa.review?.test_cases ?? {};
need((tc.positive ?? []).length === 5, "review.test_cases.positive needs 5 cases");
need((tc.negative ?? []).length === 3, "review.test_cases.negative needs 3 cases");
for (const c of tc.positive ?? []) need(c.description && c.prompt && c.tools_triggered && c.expected_behavior, `positive case "${c.description}" incomplete`);
const demo = oa.review?.demo_recording_url ?? "";
// optional while the plugin is not submitted; the directory asks for a demo video at submission
if (demo && !/^https:\/\//.test(demo)) errors.push("review.demo_recording_url must be an https URL");
need(oa.review?.commerce === false || typeof oa.review?.commerce_description === "string", "review.commerce required");
if (oa.onboardingSkill) need(existsSync(join(root, oa.onboardingSkill)), `${oa.onboardingSkill} does not exist`);

const skillsDir = join(root, "skills");
for (const d of readdirSync(skillsDir)) {
  const file = join(skillsDir, d, "SKILL.md");
  if (!existsSync(file)) continue;
  const fm = /^---\n([\s\S]*?)\n---/.exec(readFileSync(file, "utf8"))?.[1] ?? "";
  const name = /^name:\s*(.+)$/m.exec(fm)?.[1]?.trim();
  const desc = /^description:\s*(.+)$/m.exec(fm)?.[1]?.trim();
  need(name === d, `skills/${d}: frontmatter name must equal the folder name`);
  need(desc && desc.length <= 1024, `skills/${d}: description required, at most 1024 characters`);
}
const forbidden = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? forbidden(join(dir, e.name)) : /\.app\.json$|^hooks\.json$/.test(e.name) ? [join(dir, e.name)] : [],
  );
need(forbidden(root).length === 0, `package must not contain .app.json or hooks: ${forbidden(root)}`);

for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`error: ${e}`);
  process.exit(1);
}
console.log(`plugins/openai: valid (${warnings.length} warning${warnings.length === 1 ? "" : "s"})`);

if (process.argv.includes("--zip")) {
  const out = resolve(import.meta.dirname, "..", "dist");
  mkdirSync(out, { recursive: true });
  const zip = join(out, "novum-search-openai-plugin.zip");
  execFileSync("zip", ["-r", "-X", "-q", zip, ".", "-x", ".DS_Store", "README.md"], { cwd: root });
  console.log(`wrote ${zip}`);
}
