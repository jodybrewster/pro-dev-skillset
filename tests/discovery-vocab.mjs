#!/usr/bin/env node
// Proposes candidate vocabulary for each plugin's `discovery.terms` from the plugin's own content, so the
// terms are derived from what the plugin teaches and not hand-picked (docs/capability-discovery.md).
//
//   node tests/discovery-vocab.mjs                    # top candidates for every plugin with a discovery block
//   node tests/discovery-vocab.mjs pro-database       # one plugin
//   node tests/discovery-vocab.mjs --top 60 --json    # more candidates, as JSON
//
// Sources, per plugin: the skills' SKILL.md files (frontmatter description, headings, backticked names),
// the sidecar files next to each SKILL.md (headings and backticked names), CAPABILITIES.md, the agents'
// descriptions and the commands' descriptions. A candidate is an identifier-shaped token: a backticked name,
// a camelCase or PascalCase identifier, a snake_case name, a dotted API, an error or diagnostic code or an
// ALLCAPS acronym, plus short heading phrases. A candidate is scored by how often it occurs in the plugin and
// how few other plugins use it (inverse plugin frequency), so a name that every plugin mentions is dropped.
// Candidates that the discovery block already lists are left out. The output is a proposal: a person curates
// it, keeping names that someone would type when asking for this domain's help and dropping words that are
// common in ordinary coding requests.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGINS = join(ROOT, "plugins");

const argv = process.argv.slice(2);
let top = 40;
let asJson = false;
const only = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--top") top = Number(argv[++i]) || 40;
  else if (argv[i] === "--json") asJson = true;
  else if (argv[i].startsWith("--")) { console.error(`discovery-vocab: unknown argument ${argv[i]}`); process.exit(2); }
  else only.push(argv[i]);
}

const read = (p) => { try { return readFileSync(p, "utf8"); } catch { return ""; } };
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };

function files(dir, out = [], depth = 0) {
  if (depth > 4 || !isDir(dir)) return out;
  for (const n of readdirSync(dir)) {
    if (n === "evals" || n === "node_modules" || n.startsWith(".")) continue;
    const p = join(dir, n);
    if (isDir(p)) files(p, out, depth + 1);
    else if (n.endsWith(".md")) out.push(p);
  }
  return out;
}

const STOP = new Set("true false null undefined none the and for with this that from into when then also only more most each other some such than your you are not use used using new old see example examples note notes todo yes no etc eg ie json yaml html css url uri api http https cli ci cd pr id ids ok md sdk ui ux db os io".split(" "));

function frontmatterDescription(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return "";
  const d = m[1].match(/^description:\s*(.*)$/m);
  return d ? d[1] : "";
}

// Text worth mining: descriptions, headings, backticked spans and the lines of CAPABILITIES.md tables.
function mine(text, isCapabilities) {
  const parts = [];
  const desc = frontmatterDescription(text);
  if (desc) parts.push(desc);
  for (const line of text.split("\n")) {
    if (/^#{1,4}\s/.test(line)) parts.push(line.replace(/^#+\s*/, ""));
    else if (isCapabilities && line.trim().startsWith("|")) parts.push(line);
  }
  const ticks = [...text.matchAll(/`([^`\n]{2,48})`/g)].map((m) => m[1]);
  return { prose: parts.join("\n"), ticks };
}

const SHAPES = [
  /\b[a-z]+(?:[A-Z][a-z0-9]+)+\b/g, // camelCase
  /\b(?:[A-Z][a-z0-9]+){2,}\b/g, // PascalCase
  /\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g, // snake_case
  /\b[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)+\b/g, // dotted API
  /\b[A-Z]{2,}[0-9]{3,}\b/g, // error and diagnostic codes
  /\b[A-Z]{3,}\b/g, // acronyms
  /\b[a-z]+(?:-[a-z0-9]+){1,3}\b/g, // kebab names (tools, flags, packages)
];

function candidatesOf(text, isCapabilities) {
  const { prose, ticks } = mine(text, isCapabilities);
  const out = new Map();
  const add = (t, weight) => {
    const k = t.replace(/^[`.\-_]+|[`.\-_,;:]+$/g, "");
    if (k.length < 3 || k.length > 40 || STOP.has(k.toLowerCase())) return;
    if (/^\d+$/.test(k) || /\s/.test(k) && k.split(/\s+/).length > 3) return;
    out.set(k, (out.get(k) || 0) + weight);
  };
  for (const t of ticks) {
    if (!t.includes(" ") || t.split(" ").length <= 2) add(t.trim(), 2);
  }
  const hay = prose + "\n" + ticks.join("\n");
  for (const rx of SHAPES) for (const m of hay.matchAll(rx)) add(m[0], 1);
  return out;
}

const plugins = readdirSync(PLUGINS).filter((n) => isDir(join(PLUGINS, n)));
const block = (name) => {
  for (const f of ["specialist.json", "discovery.json"]) {
    const p = join(PLUGINS, name, f);
    if (!existsSync(p)) continue;
    try { const d = JSON.parse(read(p)); if (d.discovery) return d.discovery; } catch { /* skip */ }
  }
  return null;
};

const perPlugin = new Map();
for (const name of plugins) {
  const counts = new Map();
  const sources = [];
  const cap = join(PLUGINS, name, "CAPABILITIES.md");
  const list = [];
  if (existsSync(cap)) list.push([cap, true]);
  for (const sub of ["skills", "agents", "commands"]) for (const f of files(join(PLUGINS, name, sub))) list.push([f, false]);
  for (const [f, isCap] of list) {
    sources.push(f.slice(PLUGINS.length + 1));
    for (const [k, w] of candidatesOf(read(f), isCap)) counts.set(k, (counts.get(k) || 0) + w);
  }
  perPlugin.set(name, { counts, sources });
}

const df = new Map();
for (const { counts } of perPlugin.values()) for (const k of new Set([...counts.keys()].map((x) => x.toLowerCase()))) df.set(k, (df.get(k) || 0) + 1);
const N = perPlugin.size;

const report = {};
for (const name of plugins) {
  if (only.length && !only.includes(name)) continue;
  const b = block(name);
  if (!b) continue;
  const known = new Set([...(b.strong || []), ...(b.weak || []), ...(b.terms || []), ...(b.stack || [])].map((x) => x.toLowerCase()));
  const { counts, sources } = perPlugin.get(name);
  const rows = [];
  for (const [k, c] of counts) {
    const low = k.toLowerCase();
    if (known.has(low) || [...known].some((x) => x === low.replace(/[-_.]/g, " "))) continue;
    const ipf = Math.log(1 + N / df.get(low));
    if (df.get(low) > 2) continue;
    rows.push({ term: k, score: Math.round(c * ipf * 100) / 100, uses: c });
  }
  rows.sort((a, c) => c.score - a.score || a.term.localeCompare(c.term));
  report[name] = { sources: sources.length, candidates: rows.slice(0, top) };
}

if (asJson) console.log(JSON.stringify(report, null, 2));
else {
  for (const [name, r] of Object.entries(report)) {
    console.log(`\n${name} (${r.sources} source files)`);
    console.log("  " + r.candidates.map((c) => c.term).join(", "));
  }
}
