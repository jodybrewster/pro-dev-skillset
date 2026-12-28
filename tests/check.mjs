#!/usr/bin/env node
// Static checks for the pro-dev-skillset marketplace.
// Zero dependencies — runs on any Node >= 18. Deterministic, no API key.
//
//   node tests/check.mjs            # run all checks
//   node tests/check.mjs versions   # run one check by name
//
// Exit 0 = all checks pass (warnings allowed). Exit 1 = at least one failure.
// This is the same gate CI runs; it also ships (in spirit) as /pro-dev check
// for the installed marketplace. See tests/README.md.

import { readFileSync, readdirSync, existsSync, statSync, lstatSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { runGitSafeCases } from "./git-safe.mjs";
import { runGuardCases } from "./guards.mjs";
import { runSecurityHookCases } from "./security-hooks.mjs";
import { runSdlcHookCases } from "./sdlc-hooks.mjs";
import { runExecuteCases } from "./execute.mjs";
import { runCleanupCases } from "./cleanup.mjs";
import { runFactoryCases } from "./factory.mjs";
import { runIdsCases, changeIdProblems } from "./ids.mjs";
import { runSdlcEgmCases } from "./sdlc-egm.mjs";
import { runMethodologyCases } from "./methodology.mjs";
import { runDemoKitCases } from "./demo-kit.mjs";
import { runQualityHookCases } from "./quality-hooks.mjs";
import { runShipHookCases } from "./ship-hooks.mjs";
import { runShipCheckCases } from "./ship-check.mjs";
import { runShipPreflightCases } from "./ship-preflight.mjs";
import { runShipDeployCases } from "./ship-deploy.mjs";
import { runShipVersionCases } from "./ship-version.mjs";
import { runFormatHookCases } from "./format-hook.mjs";
import { runIncidentCases } from "./incident.mjs";
import { runLessonsCases } from "./lessons.mjs";
import { runVisualCases } from "./visual.mjs";
import { runRequiredDocsCases } from "./required-docs.mjs";
import { runCodexRunCases } from "./codex-run.mjs";
import { runLegalHookCases } from "./legal-hooks.mjs";
import { runMemoryHookCases } from "./memory-hooks.mjs";
import { runDocHookCases } from "./doc-hooks.mjs";
import { runProDevCases } from "./pro-dev.mjs";
import { runGoldfishCases } from "./goldfish.mjs";
import { spawnSync } from "node:child_process";
import { coverageProblems } from "./lib/coverage.mjs";
import { WORKFLOW_PLUGINS, listComponents, listCaseTags, coverageDiff } from "./lib/components.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGINS_DIR = join(ROOT, "plugins");

// ── allowlists for the router-resolve check ────────────────────────────────
// Skills the router intentionally names but that are NOT installed yet
// (roadmap / integration-doc phases). Listed so router drift fails loudly
// while planned references stay green. Trim as each lands.
const PLANNED = new Set([
  "api-and-interface-design", "source-driven-development",
  "context-engineering", "doubt-driven-development",
  "frontend-ui-engineering", "code-simplification",
  "performance-optimization", "security-and-hardening",
  "ci-cd-and-automation", "shipping-and-launch",
  "documentation-and-adrs", "deprecation-and-migration",
]);
// Engines/skills that live OUTSIDE this marketplace, reached via a bridge.
const EXTERNAL = new Set([
  "qa-do", "qa-start", "playwright-automation", "visual-testing", "impeccable",
  "lavish-axi",
  "web-design-engineer", "tastemaker", "ideagram", "video-to-superprompt",
]);
// Built-in or shipped slash commands the router references with a leading /.
// Claude-only dependency aggregators: pro-dev-starter, and the one-release pro-starter shim that depends on it.
// Bridge skills: each routes to an engine installed outside the marketplace.
const BRIDGES = [
  "qa-suite", "impeccable-bridge", "lavish", "taste-skills-bridge",
  "web-design-engineer-bridge", "tastemaker-bridge", "mengto-skills-bridge",
  "next-skills-bridge", "egm-bridge", "spec-kit-bridge",
  "vercel-skills-bridge", "vercel-deploy-bridge", "react-patterns-bridge",
];
// Bridges with no engines.json row, on purpose: their upstream skills ship inside the
// project's own dependencies, so nothing is installed for /pro-core:pro-dev to manage (ADR-0033).
const ROWLESS_BRIDGES = new Set(["tanstack-intent-bridge"]);
const CLAUDE_ONLY_AGGREGATORS = new Set(["pro-starter", "pro-dev-starter"]);
const COMMANDS = new Set(["code-review", "simplify", "pro-dev", "validate", "document", "api-docs", "critique-screen", "security-audit", "security-review", "threat-model"]);
// Wikilink targets that resolve outside the skill set (bridged routers).
const EXTERNAL_WIKILINKS = new Set(["qa-do", "qa-start"]);
// Frontmatter keys guaranteed portable by Codex / Agent Skills.
const PORTABLE_SKILL_FM_KEYS = new Set(["name", "description", "tags", "tools", "model"]);
// Optional engine rows that no profile and no alwaysAsk entry decides, on purpose.
// figma needs a Figma account and an authorized connector, so no project profile
// turns it on. Everything else optional belongs to a profile or to alwaysAsk.
const PROFILE_EXEMPT_ENGINES = new Set(["figma"]);
// The package managers a prerequisite install argv may start with. The install runs
// with no shell, so anything outside this set has not been reviewed.
const PREREQ_INSTALLERS = new Set(["winget", "brew", "apt-get"]);
// Trees the command-namespace rule does not reach. Vendored upstream content is not ours to
// edit; an eval prompt is simulated user input, and a person typing a half-remembered command
// is realistic input; test fixtures record prompts, not instructions anyone follows.
const NAMESPACE_EXEMPT_PREFIXES = ["plugins/pro-spdd/upstream/", "tests/"];


// ── tiny helpers ────────────────────────────────────────────────────────────
const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
const listDirs = (p) => (isDir(p) ? readdirSync(p).filter((d) => isDir(join(p, d))) : []);
const rel = (p) => relative(ROOT, p);

function walkFiles(dir, predicate = () => true, acc = []) {
  if (!isDir(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const r = rel(p);
    if (r.includes("/upstream/") || r.includes("/__pycache__/")) continue;
    if (statSync(p).isDirectory()) walkFiles(p, predicate, acc);
    else if (predicate(p)) acc.push(p);
  }
  return acc;
}

function parseFrontmatter(text) {
  // Minimal YAML frontmatter: a leading `---` block of `key: value` lines.
  if (!text.startsWith("---")) return { keys: [], data: {}, body: text };
  const end = text.indexOf("\n---", 3);
  if (end === -1) return { keys: [], data: {}, body: text };
  const block = text.slice(3, end).replace(/^\n/, "");
  const body = text.slice(end + 4);
  const data = {};
  const keys = [];
  for (const line of block.split("\n")) {
    const m = line.match(/^([A-Za-z0-9_-]+):\s?(.*)$/);
    if (m) {
      const val = m[2].replace(/^["']|["']$/g, ""); // strip surrounding quotes
      keys.push(m[1]); data[m[1]] = val;
    }
  }
  return { keys, data, body };
}

function readJSON(p) {
  return JSON.parse(readFileSync(p, "utf8"));
}

// caret-only semver satisfaction (the only operator used in plugin.json deps)
function satisfiesCaret(version, range) {
  const want = range.replace(/^[\^~]/, "").split(".").map(Number);
  const have = version.split(".").map(Number);
  if (range.startsWith("^")) {
    if (want[0] > 0) return have[0] === want[0] && cmp(have, want) >= 0;
    if (want[1] > 0) return have[0] === 0 && have[1] === want[1] && cmp(have, want) >= 0;
    return have[0] === 0 && have[1] === 0 && have[2] === (want[2] | 0);
  }
  return cmp(have, want) >= 0;
}
const cmp = (a, b) => {
  for (let i = 0; i < 3; i++) { if ((a[i] | 0) !== (b[i] | 0)) return (a[i] | 0) - (b[i] | 0); }
  return 0;
};

// ── shared repo model, built once ───────────────────────────────────────────
function loadModel() {
  const marketplace = readJSON(join(ROOT, ".claude-plugin", "marketplace.json"));
  const mpByName = new Map(marketplace.plugins.map((p) => [p.name, p]));
  const plugins = [];
  const skillSlugs = new Set();
  const agentSlugs = new Set();
  for (const name of listDirs(PLUGINS_DIR)) {
    const dir = join(PLUGINS_DIR, name);
    const manifestPath = join(dir, ".claude-plugin", "plugin.json");
    const codexManifestPath = join(dir, ".codex-plugin", "plugin.json");
    const manifest = existsSync(manifestPath) ? readJSON(manifestPath) : null;
    const codexManifest = existsSync(codexManifestPath) ? readJSON(codexManifestPath) : null;
    const skills = [];
    for (const slug of listDirs(join(dir, "skills"))) {
      const skillMd = join(dir, "skills", slug, "SKILL.md");
      if (existsSync(skillMd)) {
        skills.push({ slug, plugin: name, path: skillMd });
        skillSlugs.add(slug);
      }
    }
    const agents = [];
    const agentsDir = join(dir, "agents");
    if (isDir(agentsDir)) {
      for (const f of readdirSync(agentsDir)) {
        if (!f.endsWith(".md")) continue;
        const slug = f.replace(/\.md$/, "");
        agents.push({ slug, plugin: name, path: join(agentsDir, f) });
        agentSlugs.add(slug);
      }
    }
    plugins.push({ name, dir, manifestPath, manifest, codexManifestPath, codexManifest, skills, agents });
  }
  return { marketplace, mpByName, plugins, skillSlugs, agentSlugs };
}

// ── checks ──────────────────────────────────────────────────────────────────
// Each check(model) -> { failures: string[], warnings: string[] }
const checks = {};

// A specialist plugin (ADR-0031) is opt-in by design - architecture, marketing, a
// cloud or a language - and declares the "specialist" keyword in its Claude
// manifest. It is never part of pro-dev-starter and the router does not list it.
const isSpecialist = (p) => Array.isArray(p.manifest?.keywords) && p.manifest.keywords.includes("specialist");

// version-bump law, mechanized: plugin.json == marketplace entry, deps satisfiable
checks.versions = (m) => {
  const failures = [], warnings = [];
  if (!m.marketplace.metadata?.version) failures.push("marketplace.json missing metadata.version");
  const versionByName = new Map();
  for (const p of m.plugins) {
    if (!p.manifest) { failures.push(`${p.name}: missing .claude-plugin/plugin.json`); continue; }
    versionByName.set(p.name, p.manifest.version);
    if (p.manifest.name !== p.name)
      failures.push(`${p.name}: plugin.json name "${p.manifest.name}" != dir name`);
    const entry = m.mpByName.get(p.name);
    if (!entry) { failures.push(`${p.name}: absent from marketplace.json plugins[]`); continue; }
    if (entry.version !== p.manifest.version)
      failures.push(`${p.name}: marketplace.json says ${entry.version} but plugin.json says ${p.manifest.version} (version-bump law)`);
  }
  // dependency constraints within this marketplace
  for (const p of m.plugins) {
    for (const dep of p.manifest?.dependencies ?? []) {
      if (typeof dep !== "string") continue; // object-form = cross-marketplace, skip
      const mt = dep.match(/^([^@]+)@([^@]+)@(.+)$/);
      if (!mt) { warnings.push(`${p.name}: unparseable dependency "${dep}"`); continue; }
      const [, depName, mkt, range] = mt;
      if (mkt !== "pro-dev-skillset") continue;
      const have = versionByName.get(depName);
      if (!have) { failures.push(`${p.name}: depends on ${depName} which is not in this marketplace`); continue; }
      if (!satisfiesCaret(have, range))
        failures.push(`${p.name}: dependency ${depName}@${range} not satisfied by installed ${have}`);
    }
  }
  // Cross-marketplace deps must not use a "*" constraint.
  //
  // When an upstream plugin.json omits `version`, Claude Code falls back to the
  // marketplace's git commit SHA as the plugin's version string. The dependency
  // resolver cannot match a SHA against any range - "*" included - so the
  // dependent plugin fails to load with "Requires <dep> *, installed version
  // unknown" even though the dependency is installed and enabled. This bit
  // pro-execution and pro-starter via worktrunk@worktrunk.
  //
  // Install cross-marketplace companions explicitly from
  // templates/install-companions.sh instead of declaring a hard dependency.
  for (const p of m.plugins) {
    for (const dep of p.manifest?.dependencies ?? []) {
      if (typeof dep !== "object" || !dep.marketplace) continue;
      if (dep.marketplace === "pro-dev-skillset") continue;
      if (dep.version === "*" || dep.version == null)
        failures.push(
          `${p.name}: cross-marketplace dependency ${dep.name}@${dep.marketplace} uses a "*" constraint - ` +
          `it resolves to "unknown" and blocks plugin load. Install it via templates/install-companions.sh instead.`
        );
    }
  }
  return { failures, warnings };
};

// every SKILL.md has name+description, no forbidden keys, name matches dir
checks.frontmatter = (m) => {
  const failures = [], warnings = [];
  for (const p of m.plugins) for (const s of p.skills) {
    const { keys, data } = parseFrontmatter(readFileSync(s.path, "utf8"));
    if (!data.name) failures.push(`${rel(s.path)}: frontmatter missing 'name'`);
    if (!data.description) failures.push(`${rel(s.path)}: frontmatter missing 'description'`);
    if (data.name && data.name !== s.slug)
      warnings.push(`${rel(s.path)}: frontmatter name "${data.name}" != dir "${s.slug}"`);
    for (const k of keys)
      if (!PORTABLE_SKILL_FM_KEYS.has(k))
        failures.push(`${rel(s.path)}: non-portable frontmatter key '${k}' (Codex skill frontmatter should stay portable)`);
  }
  return { failures, warnings };
};

// Codex parity: flag Claude-Code-only terms across the plugin surface, not just SKILL.md bodies.
checks["codex-parity"] = (m) => {
  const failures = [], warnings = [];
  const hardPatterns = [/\bTodoWrite\b/, /\bTaskCreate\b/, /\bTaskUpdate\b/];
  const softPatterns = [
    { re: /\bTask tool\b/, note: "mention Codex/fresh-agent fallback when naming Claude Code's Task tool" },
    { re: /\bmcp__[A-Za-z0-9_]+\b/, note: "keep MCP tool names in adapter/fallback prose, never as a required path" },
  ];
  const files = m.plugins.flatMap((p) =>
    walkFiles(p.dir, (f) => /\.md$/.test(f))
  );
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    text.split("\n").forEach((line, i) => {
      for (const re of hardPatterns)
        if (re.test(line))
          failures.push(`${rel(file)}:${i + 1}: Claude-Code-only tool name — ${line.trim().slice(0, 90)}`);
      for (const { re, note } of softPatterns) {
        if (!re.test(line)) continue;
        const hasFallback =
          /Codex|harness|fallback|adapter|unavailable|optional|if .*available|when .*available/i.test(line);
        if (!hasFallback)
          warnings.push(`${rel(file)}:${i + 1}: harness-specific surface (${note}) — ${line.trim().slice(0, 90)}`);
      }
    });
  }
  return { failures, warnings };
};

checks["codex-manifests"] = (m) => {
  const failures = [], warnings = [];
  const codexMarketplacePath = join(ROOT, ".agents", "plugins", "marketplace.json");
  if (!existsSync(codexMarketplacePath)) {
    failures.push(".agents/plugins/marketplace.json missing (Codex marketplace)");
  } else {
    const codexMarketplace = readJSON(codexMarketplacePath);
    const entries = new Map((codexMarketplace.plugins ?? []).map((p) => [p.name, p]));
    for (const p of m.plugins) {
      if (CLAUDE_ONLY_AGGREGATORS.has(p.name)) continue; // Claude dependency aggregators; Codex installs concrete plugins.
      const entry = entries.get(p.name);
      if (!entry) failures.push(`${p.name}: missing from .agents/plugins/marketplace.json`);
      else if (entry.source?.path !== `./plugins/${p.name}`)
        failures.push(`${p.name}: Codex marketplace path should be ./plugins/${p.name}`);
    }
  }

  for (const p of m.plugins) {
    if (CLAUDE_ONLY_AGGREGATORS.has(p.name)) continue;
    if (!p.codexManifest) {
      failures.push(`${p.name}: missing .codex-plugin/plugin.json`);
      continue;
    }
    if (p.codexManifest.name !== p.manifest?.name)
      failures.push(`${p.name}: Codex manifest name differs from Claude manifest`);
    if (p.codexManifest.version !== p.manifest?.version)
      failures.push(`${p.name}: Codex manifest version ${p.codexManifest.version} differs from Claude manifest ${p.manifest?.version}`);
    if (!p.codexManifest.skills && p.skills.length)
      failures.push(`${p.name}: Codex manifest missing skills path`);
    if (p.codexManifest.skills && p.codexManifest.skills !== "./skills/")
      warnings.push(`${p.name}: Codex manifest skills path is ${p.codexManifest.skills}, expected ./skills/`);
  }
  return { failures, warnings };
};

// every @sidecar / relative .md link referenced by a SKILL.md exists on disk
checks.references = (m) => {
  const failures = [], warnings = [];
  for (const p of m.plugins) for (const s of p.skills) {
    const body = readFileSync(s.path, "utf8");
    const skillDir = dirname(s.path);
    const refs = new Set();
    for (const mt of body.matchAll(/@([\w./-]+\.md)\b/g)) refs.add(mt[1]);
    for (const mt of body.matchAll(/\]\((\.{0,2}\/?[\w./-]+\.md)(?:#[\w-]+)?\)/g)) {
      if (!/^https?:/.test(mt[1])) refs.add(mt[1]);
    }
    for (const r of refs) {
      if (existsSync(resolve(skillDir, r))) continue;
      if (existsSync(resolve(ROOT, r))) continue; // repo-root relative
      failures.push(`${rel(s.path)}: references missing file '${r}'`);
    }
  }
  return { failures, warnings };
};

// [[wikilinks]] resolve to a real skill slug or a known external bridge target
checks.wikilinks = (m) => {
  const failures = [], warnings = [];
  for (const p of m.plugins) for (const s of p.skills) {
    const body = readFileSync(s.path, "utf8");
    for (const mt of body.matchAll(/\[\[([a-z0-9-]+)\]\]/g)) {
      const target = mt[1];
      if (m.skillSlugs.has(target) || EXTERNAL_WIKILINKS.has(target)) continue;
      failures.push(`${rel(s.path)}: wikilink [[${target}]] resolves to no skill`);
    }
  }
  return { failures, warnings };
};

// router drift: every hyphenated slug in using-pro-dev's fenced router block
// resolves to a real skill, a planned/external/command allowlist, or a -lead alias
checks.router = (m) => {
  const failures = [], warnings = [];
  const router = m.plugins.flatMap((p) => p.skills).find((s) => s.slug === "using-pro-dev");
  if (!router) { failures.push("using-pro-dev skill not found"); return { failures, warnings }; }
  const text = readFileSync(router.path, "utf8");
  const fence = text.match(/```([\s\S]*?)```/);
  if (!fence) { failures.push("using-pro-dev has no fenced router block"); return { failures, warnings }; }
  // route targets are the first slug after each → arrow (ignore prose to the
  // left of arrows and pipeline abbreviations inside parentheticals)
  const tokens = new Set();
  // drop (parenthetical) tags first — they hold plugin names and the SPDD
  // pipeline abbreviations (story→…→sync), not route targets
  const routerBody = fence[1].replace(/\([^)]*\)/g, "");
  for (const mt of routerBody.matchAll(/→\s*\/?([a-z][a-z0-9]*(?:-[a-z0-9]+)*)/g)) tokens.add(mt[1]);
  for (const t of tokens) {
    if (t.startsWith("pro-")) continue;                  // plugin names
    if (!t.includes("-") && !m.skillSlugs.has(t)) continue; // bare prose word (pure/open)
    if (m.skillSlugs.has(t)) continue;                   // real skill
    if (m.agentSlugs.has(t)) continue;                   // real subagent
    if (m.skillSlugs.has(`${t}-lead`)) continue;         // spdd-* family alias
    if (PLANNED.has(t) || EXTERNAL.has(t) || COMMANDS.has(t)) continue;
    failures.push(`router references "${t}" — not a skill, planned, external, or command (drift?)`);
  }
  // inverse drift: shipped skills that the router never mentions
  for (const p of m.plugins) {
    // skip plugins the router references by family/abbreviation, not exact slug
    if (["pro-starter", "pro-dev-starter", "pro-nextjs", "pro-astro", "pro-electron",
         "pro-data", "pro-design", "pro-spdd", "pro-research"].includes(p.name)) continue;
    if (p.name === "pro-tanstack") continue; // stack plugin not routed by using-pro-dev
    // specialist plugins are opt-in domains the router does not route into
    if (isSpecialist(p)) continue;
    for (const s of p.skills) {
      if (s.slug === "using-pro-dev") continue;
      if (!text.includes(s.slug)) warnings.push(`router never mentions shipped skill ${p.name}/${s.slug}`);
    }
  }
  return { failures, warnings };
};

// pro-dev-starter dependency integrity: all same-marketplace deps resolve, all
// default-stack plugins are covered. Stack and method plugins (pro-nextjs,
// pro-astro, pro-tanstack, pro-spdd, pro-legal) are opt-in; the pro-starter shim and
// pro-dev-starter itself are never listed as their own dependency.
checks["pro-dev-starter"] = (m) => {
  const failures = [], warnings = [];
  const starter = m.plugins.find((p) => p.name === "pro-dev-starter");
  if (!starter?.manifest) {
    failures.push("pro-dev-starter: missing .claude-plugin/plugin.json");
    return { failures, warnings };
  }
  const deps = starter.manifest.dependencies ?? [];
  // same-marketplace deps: object form without a `marketplace` key
  const sameMktDeps = new Set(
    deps.filter((d) => typeof d === "object" && !d.marketplace).map((d) => d.name)
  );
  // every same-marketplace dep must resolve to a real plugin
  for (const name of sameMktDeps) {
    if (!m.mpByName.has(name))
      failures.push(`pro-dev-starter: dependency "${name}" not found in marketplace`);
  }
  // opt-in plugins are intentionally excluded from the default stack
  const OPT_IN = new Set(["pro-nextjs", "pro-astro", "pro-electron", "pro-tanstack", "pro-ai-sdlc", "pro-ai-sdlc-egm", "pro-spdd", "pro-egm", "pro-speckit", "pro-legal", "pro-starter", "pro-dev-starter"]);
  for (const p of m.plugins) {
    if (OPT_IN.has(p.name) || isSpecialist(p)) continue;
    if (!sameMktDeps.has(p.name))
      warnings.push(`pro-dev-starter: "${p.name}" is in the marketplace but not in pro-dev-starter dependencies`);
  }
  return { failures, warnings };
};

// Ask git which of these repo-relative paths are tracked, in one batched call.
// `git ls-files -z -- <paths>` prints cwd-relative, NUL-separated, never-quoted
// paths for exactly the tracked subset, so its output compares directly against
// what we pass in. Returns `{ reason }` instead of an answer when git cannot
// answer at all - no git binary, not a repository, or a hung call - so the
// caller can degrade to a warning rather than crash the gate on a question
// nothing in the environment can settle.
function gitTrackedPaths(relPaths) {
  if (!relPaths.length) return { tracked: new Set() };
  const res = spawnSync("git", ["ls-files", "-z", "--", ...relPaths], {
    cwd: ROOT, encoding: "utf8", timeout: 10_000, maxBuffer: 8 << 20,
  });
  if (res.error) {
    const code = res.error.code;
    if (code === "ENOENT") return { reason: "git is not on PATH" };
    if (code === "ETIMEDOUT") return { reason: "git ls-files did not answer within 10s" };
    return { reason: `git ls-files failed (${code ?? res.error.message})` };
  }
  if (res.signal) return { reason: `git ls-files was killed (${res.signal}) after 10s` };
  if (res.status !== 0) {
    const why = String(res.stderr ?? "").split("\n").find((l) => l.trim()) ?? "no stderr";
    return { reason: `git ls-files exited ${res.status}: ${why.trim()}` };
  }
  return { tracked: new Set(res.stdout.split("\0").filter(Boolean)) };
}

// An existing-but-untracked hook script is a normal transient state on a working
// branch - the script was just written and has not been staged yet - so failing
// on it would make this gate red for every in-progress branch. In CI the working
// tree is a fresh checkout that contains tracked files and nothing else, so the
// same finding there means the reference is genuinely unshippable. Hence: warn
// locally, fail in CI. `CI` is set by GitHub Actions (which is what runs this
// gate) and by every other mainstream provider; unset/empty/0/false = local.
const CI_ENV = String(process.env.CI ?? "").trim().toLowerCase();
const IN_CI = CI_ENV !== "" && CI_ENV !== "0" && CI_ENV !== "false";

// hook wiring: Claude Code auto-loads ONLY hooks/hooks.json. Extra hook files
// must be declared in plugin.json "hooks" or they are silently never loaded —
// which is exactly how eight hooks in this repo sat dead. Also verifies every
// ${CLAUDE_PLUGIN_ROOT} script a hook shells out to actually exists *and* is
// tracked by git, because "exists" is only true of the tree you are standing in.
checks.hooks = (m) => {
  const failures = [], warnings = [];
  const referenced = [];   // { cfgPath, script, repoPath } per hook script on disk
  const VALID_EVENTS = new Set([
    "PreToolUse", "PostToolUse", "UserPromptSubmit", "Notification",
    "Stop", "SubagentStop", "SessionStart", "SessionEnd", "PreCompact",
  ]);
  for (const p of m.plugins) {
    const hooksDir = join(p.dir, "hooks");
    const jsonFiles = isDir(hooksDir)
      ? readdirSync(hooksDir).filter((f) => f.endsWith(".json"))
      : [];
    if (!jsonFiles.length) continue;

    // which files does Claude Code actually load?
    const raw = p.manifest?.hooks;
    const declared = new Set(
      (Array.isArray(raw) ? raw : raw ? [raw] : [])
        .filter((h) => typeof h === "string")
        .map((h) => h.replace(/^\.\//, ""))
    );
    const loaded = new Set([...declared]);
    if (jsonFiles.includes("hooks.json")) loaded.add("hooks/hooks.json");

    if (!loaded.size)
      failures.push(`${p.name}: hooks/ has ${jsonFiles.length} config(s) but no hooks/hooks.json and no plugin.json "hooks" entry — none of them ever fire`);

    for (const f of jsonFiles) {
      if (loaded.has(`hooks/${f}`)) continue;
      failures.push(`${p.name}: hooks/${f} is never loaded (only hooks/hooks.json is auto-discovered; declare extras in plugin.json "hooks")`);
    }

    for (const f of jsonFiles) {
      const cfgPath = join(hooksDir, f);
      let cfg;
      try { cfg = readJSON(cfgPath); }
      catch { failures.push(`${rel(cfgPath)}: invalid JSON`); continue; }
      const events = cfg.hooks ?? {};
      if (!Object.keys(events).length)
        failures.push(`${rel(cfgPath)}: no hook events defined under "hooks"`);
      for (const event of Object.keys(events)) {
        if (!VALID_EVENTS.has(event))
          failures.push(`${rel(cfgPath)}: unknown hook event "${event}" (case-sensitive)`);
      }
      // scripts referenced via ${CLAUDE_PLUGIN_ROOT} must be on disk
      for (const mt of JSON.stringify(cfg).matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+\.(?:py|sh|mjs|js))/g)) {
        if (!existsSync(join(p.dir, mt[1]))) {
          failures.push(`${rel(cfgPath)}: references missing script '${mt[1]}'`);
          continue;
        }
        referenced.push({ cfgPath, script: mt[1], repoPath: rel(join(p.dir, mt[1])) });
      }
    }
  }

  // ...and being on disk is not the same as being in the repository. An install
  // resolves ${CLAUDE_PLUGIN_ROOT} against a clone of this marketplace, so a
  // script that only ever lived in someone's working tree is simply absent
  // there: the hook command dies with a Python "can't open file" and exit 2 -
  // which on Stop is Claude Code's *block* code, so every turn-end would loop
  // with that error injected as the instruction.
  const unique = [...new Map(referenced.map((r) => [`${r.cfgPath}::${r.script}`, r])).values()];
  const { tracked, reason } = gitTrackedPaths([...new Set(unique.map((r) => r.repoPath))]);
  if (reason) {
    warnings.push(`hook scripts not checked for git tracking - ${reason}`);
  } else {
    for (const r of unique) {
      if (tracked.has(r.repoPath)) continue;
      const msg = `${rel(r.cfgPath)}: references untracked script '${r.script}' - ${r.repoPath} exists here but is not in git, so an installed copy of this plugin has a hook command with no script to run${IN_CI ? "" : " (git add it before pushing)"}`;
      (IN_CI ? failures : warnings).push(msg);
    }
  }
  return { failures, warnings };
};

// git-safe hook behaviour. The `hooks` check above proves the PreToolUse hook is
// wired into hooks/hooks.json and points at a script that exists; it says nothing
// about whether the script decides correctly. This runs the real git-safe.py once
// per case - the PreToolUse payload on stdin, exit code read back - and asserts
// the block/allow call. Both directions are real defects, so both FAIL: a false
// negative lets an irreversible command through, a false positive wedges the
// session on safe work.
//
// The case table lives in tests/git-safe.mjs (also runnable standalone, with
// --only=<substring>); this imports its runner so the cases exist in one place.
// No python3 / no hook script is a warning-level skip, so a runner without a
// Python interpreter never turns the gate red over a missing dependency.
checks["git-safe"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runGitSafeCases();
  if (skipped) {
    warnings.push(`git-safe hook cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) {
    failures.push("tests/git-safe.mjs produced no cases to run");
    return { failures, warnings };
  }
  for (const r of results) {
    if (r.ok) continue;
    const verb = r.actual === "block" ? "blocked" : "allowed";
    failures.push(
      `git-safe.py ${r.id}: expected ${r.expect}, hook ${verb} it (exit ${r.status}) - command: ${JSON.stringify(r.command)}`
    );
  }
  return { failures, warnings };
};

// pro-core guard helper. guardlib.py decides each new guard's mode. A lookup
// that read the global mode file would enforce a guard before its evidence period
// (ADR-0016). The case table lives in tests/guards.mjs.
checks["guards"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runGuardCases();
  if (skipped) {
    warnings.push(`guard helper cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) failures.push("tests/guards.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`guards ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// pro-security hook behaviour. One push gate (git push, gh pr create) keys off a
// diff classifier, and a gate that fires on benign work gets turned off, so both
// directions FAIL: a miss lets a security-sensitive diff leave the machine
// unreviewed, a false positive nags on benign work or on `git commit`. The case
// table lives in tests/security-hooks.mjs.
checks["security-hooks"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runSecurityHookCases();
  if (skipped) {
    warnings.push(`security hook cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) {
    failures.push("tests/security-hooks.mjs produced no cases to run");
    return { failures, warnings };
  }
  for (const r of results) {
    if (r.ok) continue;
    failures.push(`security hook ${r.id}: expected ${r.expect}, got ${r.actual}${r.reason ? ` - ${r.reason}` : ""}`);
  }
  return { failures, warnings };
};

// pro-legal hook behaviour. Same shape as security-hooks above: the planning
// gates, the ideation nudge and the release gate (tag, release, publish, deploy,
// PR, dependency-manifest commits) key off one classifier, and both directions
// FAIL. A miss ships a license or privacy problem unreviewed, a false positive
// nags on ordinary LLM, hook and subagent work until the hook gets turned off.
// The case table, including the false-positive corpus, lives in tests/legal-hooks.mjs.
checks["legal-hooks"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runLegalHookCases();
  if (skipped) {
    warnings.push(`legal hook cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) {
    failures.push("tests/legal-hooks.mjs produced no cases to run");
    return { failures, warnings };
  }
  for (const r of results) {
    if (r.ok) continue;
    failures.push(`legal hook ${r.id}: expected ${r.expect}, got ${r.actual}${r.reason ? ` - ${r.reason}` : ""}`);
  }
  return { failures, warnings };
};

// pro-legal's legal-landscape.md carries law and platform-policy facts that go
// stale. It must declare `Last verified: YYYY-MM-DD` on a line of its own; a
// missing file, a missing line or a future date fails, and a date more than 90
// days old warns. PRO_LEGAL_LANDSCAPE_FILE points the check at a fixture.
const LANDSCAPE_MAX_AGE_DAYS = 90;
checks["legal-landscape"] = () => {
  const failures = [], warnings = [];
  const file = process.env.PRO_LEGAL_LANDSCAPE_FILE || join(ROOT, "plugins", "pro-legal", "skills", "software-counsel", "legal-landscape.md");
  const shown = process.env.PRO_LEGAL_LANDSCAPE_FILE ? file : rel(file);
  if (!existsSync(file)) {
    failures.push(`${shown}: missing - software-counsel needs a dated legal landscape reference`);
    return { failures, warnings };
  }
  const m = readFileSync(file, "utf8").match(/^Last verified: (\d{4}-\d{2}-\d{2})$/m);
  if (!m) {
    failures.push(`${shown}: no line matching "Last verified: YYYY-MM-DD"`);
    return { failures, warnings };
  }
  const verified = new Date(`${m[1]}T00:00:00Z`);
  if (Number.isNaN(verified.getTime()) || verified.toISOString().slice(0, 10) !== m[1]) {
    failures.push(`${shown}: "Last verified: ${m[1]}" is not a real date`);
    return { failures, warnings };
  }
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const age = Math.floor((today - verified) / 86_400_000);
  if (age < 0) failures.push(`${shown}: "Last verified: ${m[1]}" is in the future`);
  else if (age > LANDSCAPE_MAX_AGE_DAYS) warnings.push(`${shown}: last verified ${m[1]}, ${age} days ago (over ${LANDSCAPE_MAX_AGE_DAYS}) - re-check the laws and platform terms it cites, then bump the date`);
  return { failures, warnings };
};

// memory hook behaviour (pro-core's dream/session-ledger hooks). The `hooks`
// check above proves these hooks are wired into hooks/hooks.json and point at
// scripts that exist on disk; it says nothing about whether those scripts
// decide correctly. This runs the real case table against the actual hook
// scripts - the same payload-in / exit-code-out shape as git-safe above - and
// asserts each expected outcome. It locks down one regression that was
// invisible to every existing check: the daily session ledger lives inside
// the memory directory itself, so if dream-timer.has_memory_content() counted
// the ledger file as memory content, every project would fall due at every
// interval and nudge forever with nothing ever eligible to promote - a
// permanently-firing false positive that no check on file wiring could catch,
// because the ledger file genuinely exists and the hook genuinely runs.
//
// The case table lives in tests/memory-hooks.mjs (also runnable standalone);
// this imports its runner so the cases exist in one place. No python3 / no
// hook scripts is a warning-level skip, so a runner without a Python
// interpreter never turns the gate red over a missing dependency.
checks["memory-hooks"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runMemoryHookCases();
  if (skipped) {
    warnings.push(`memory hook cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) {
    failures.push("tests/memory-hooks.mjs produced no cases to run");
    return { failures, warnings };
  }
  for (const r of results) {
    if (r.ok) continue;
    failures.push(`memory-hooks ${r.id}: ${r.detail}`);
  }
  return { failures, warnings };
};

// pro-quality doc hook (docs-to-project): the case table lives
// in tests/doc-hooks.mjs. A missing python3 or git is a warning-level skip.
checks["doc-hooks"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runDocHookCases();
  if (skipped) {
    warnings.push(`doc hook cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) {
    failures.push("tests/doc-hooks.mjs produced no cases to run");
    return { failures, warnings };
  }
  for (const r of results) if (!r.ok) failures.push(`doc-hooks ${r.id}: ${r.detail}`);
  return { failures, warnings };
};

// subagents: frontmatter sanity, name/file agreement, and Codex parity. Claude
// auto-discovers agents/*.md; Codex needs a hand-installed .toml, so a Claude-only
// doc agent silently halves the marketplace's cross-tool promise.
checks.agents = (m) => {
  const failures = [], warnings = [];
  for (const p of m.plugins) {
    for (const a of p.agents ?? []) {
      const { data } = parseFrontmatter(readFileSync(a.path, "utf8"));
      if (!data.name) failures.push(`${rel(a.path)}: frontmatter missing 'name'`);
      if (!data.description) failures.push(`${rel(a.path)}: frontmatter missing 'description'`);
      if (data.name && data.name !== a.slug)
        failures.push(`${rel(a.path)}: frontmatter name "${data.name}" != file "${a.slug}"`);

      const toml = join(p.dir, ".codex-plugin", "agents", `${a.slug}.toml`);
      if (!existsSync(toml)) {
        warnings.push(`${p.name}/${a.slug}: no Codex counterpart at .codex-plugin/agents/${a.slug}.toml`);
        continue;
      }
      const t = readFileSync(toml, "utf8");
      const nameLine = t.match(/^name\s*=\s*"([^"]+)"/m);
      if (!nameLine) failures.push(`${rel(toml)}: missing top-level name = "..."`);
      else if (nameLine[1] !== a.slug)
        failures.push(`${rel(toml)}: name "${nameLine[1]}" != file "${a.slug}"`);
      if (!/^description\s*=/m.test(t)) failures.push(`${rel(toml)}: missing description`);
      if (!/^developer_instructions\s*=/m.test(t))
        failures.push(`${rel(toml)}: missing developer_instructions body`);
    }
  }
  return { failures, warnings };
};

// eval coverage: a shipped skill with no routing case is untested routing. Twice
// now, a feature landed with a green board because nothing asserted it was
// reachable. Skills fail unless listed in tests/cases/uncovered.json, a ratchet
// that can only shrink (a listed skill that gained a case, or vanished, is stale).
// Subagents stay warnings.
checks["eval-coverage"] = (m) => {
  const failures = [], warnings = [];
  const casesPath = join(ROOT, "tests", "cases", "routing.jsonl");
  if (!existsSync(casesPath)) {
    failures.push("tests/cases/routing.jsonl missing");
    return { failures, warnings };
  }
  const covered = new Set();
  for (const line of readFileSync(casesPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t) continue;
    let c;
    try { c = JSON.parse(t); }
    catch { failures.push(`routing.jsonl: unparseable case — ${t.slice(0, 70)}`); continue; }
    for (const s of [].concat(c.expect ?? [])) covered.add(s);
  }
  const listPath = join(ROOT, "tests", "cases", "uncovered.json");
  let listed = [];
  if (!existsSync(listPath)) failures.push("tests/cases/uncovered.json missing");
  else {
    try { listed = JSON.parse(readFileSync(listPath, "utf8")); }
    catch (e) { failures.push(`tests/cases/uncovered.json: ${e.message}`); }
  }
  const skills = m.plugins.flatMap((p) => p.skills.map((s) => `${p.name}/${s.slug}`));
  failures.push(...coverageProblems(skills, covered, listed));
  for (const p of m.plugins)
    for (const a of p.agents ?? [])
      if (!covered.has(a.slug)) warnings.push(`no routing eval case expects subagent ${p.name}/${a.slug}`);
  return { failures, warnings };
};

// bridge skills send the person to /pro-dev, which installs their engine from
// the registry in plugins/pro-core/registry/engines.json
checks.bridges = (m) => {
  const failures = [], warnings = [];
  for (const p of m.plugins) for (const s of p.skills) {
    if (!BRIDGES.includes(s.slug)) continue;
    const body = readFileSync(s.path, "utf8");
    if (!/\/pro-core:pro-dev\b/.test(body))
      failures.push(`bridge ${p.name}/${s.slug}: does not name /pro-core:pro-dev`);
    if (s.slug === "vercel-deploy-bridge") {
      // this bridge owns its deploy rules; the other bridges do defer to upstream for the work
      if (body.includes("Defer to the upstream skill"))
        failures.push(`bridge ${p.name}/${s.slug}: contains "Defer to the upstream skill"; this bridge owns its rules and must not hand control to upstream`);
      body.split("\n").forEach((line, i) => {
        if (!line.includes("deploy-to-vercel")) return;
        const ok = /skills add\b/.test(line) || /^For `vercel inspect`.*follow the installed `deploy-to-vercel` skill/.test(line) || /^Do not commit `\.claude\/skills\/deploy-to-vercel\/`/.test(line);
        if (!ok) failures.push(`bridge ${p.name}/${s.slug}: line ${i + 1} names deploy-to-vercel outside the result hand-off, an install command or the do-not-commit line`);
      });
    }
  }
  // rowless bridges (ADR-0033): present, absent from the registry, honest about it, ask before npx
  const regPath = join(ROOT, "plugins", "pro-core", "registry", "engines.json");
  const regText = existsSync(regPath) ? readFileSync(regPath, "utf8") : "";
  for (const slug of ROWLESS_BRIDGES) {
    const skill = m.plugins.flatMap((p) => p.skills.map((s) => ({ p, s }))).find((x) => x.s.slug === slug);
    if (!skill) { failures.push(`rowless bridge ${slug}: skill not found`); continue; }
    if (regText.includes(`"${slug}"`)) failures.push(`rowless bridge ${slug}: appears in engines.json (ADR-0033)`);
    const body = readFileSync(skill.s.path, "utf8");
    if (!/no registry row/i.test(body)) failures.push(`rowless bridge ${slug}: body does not say it has no registry row`);
    if (!/ask(s)? (the person )?before (the first run|running)/i.test(body) || !/npx/.test(body))
      failures.push(`rowless bridge ${slug}: body does not say it asks before running npx`);
  }
  return { failures, warnings };
};

// engine registry: every bridge has a row, every row is well formed and owned by a real plugin
checks.registry = (m) => {
  const failures = [], warnings = [];
  const regPath = join(ROOT, "plugins", "pro-core", "registry", "engines.json");
  if (!existsSync(regPath)) {
    failures.push("plugins/pro-core/registry/engines.json missing");
    return { failures, warnings };
  }
  let reg;
  try { reg = readJSON(regPath); }
  catch (e) { failures.push(`engines.json: unparseable - ${e.message}`); return { failures, warnings }; }
  if (!Number.isInteger(reg.version)) failures.push("engines.json: version must be an integer");
  if (!Array.isArray(reg.engines)) { failures.push("engines.json: engines must be an array"); return { failures, warnings }; }
  const pluginNames = new Set(m.plugins.map((p) => p.name));
  const seen = new Set();
  const covered = new Set();
  const argvOk = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => typeof x === "string");
  for (const row of reg.engines) {
    const id = row?.id;
    if (typeof id !== "string" || !id) { failures.push("engines.json: a row has no string id"); continue; }
    if (seen.has(id)) failures.push(`engines.json: duplicate id "${id}"`);
    seen.add(id);
    if (!pluginNames.has(row.owner)) failures.push(`engines.json ${id}: owner "${row.owner}" is not a plugin in this marketplace`);
    if (!["skills-cli", "npx", "claude-plugin", "uv-tool", "manual-cli"].includes(row.kind)) failures.push(`engines.json ${id}: kind "${row.kind}" is not skills-cli, npx, claude-plugin, uv-tool or manual-cli`);
    // manual-cli (ADR-0018): detect-only. The person installs it by hand, so the row has no argv to run.
    const manual = row.kind === "manual-cli";
    if (manual) {
      const dk = row.detect && typeof row.detect === "object" ? Object.keys(row.detect) : [];
      if (dk.length !== 1 || dk[0] !== "bin" || typeof row.detect.bin !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(row.detect.bin))
        failures.push(`engines.json ${id}: a manual-cli row needs detect to be exactly {"bin": "<name>"}`);
      if (!Array.isArray(row.manual) || row.manual.length === 0 || row.manual.some((x) => typeof x !== "string" || !x))
        failures.push(`engines.json ${id}: a manual-cli row needs manual, a non-empty array of strings`);
      for (const k of ["install", "update"])
        if (k in row) failures.push(`engines.json ${id}: a manual-cli row must not have ${k}, pro-dev never runs it`);
    }
    if (row.kind === "uv-tool") {
      // a uv-tool row is pinned: argv that starts with uv carries --exclude-newer and a --from ending in @<40 hex>
      const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
      for (const k of ["install", "update"]) {
        const a = row[k];
        if (!argvOk(a) || a[0] !== "uv") continue;
        const after = (flag) => { const i = a.indexOf(flag); return i >= 0 ? a[i + 1] : undefined; };
        if (!ISO.test(after("--exclude-newer") ?? "")) failures.push(`engines.json ${id}: ${k} needs --exclude-newer with an ISO timestamp`);
        if (!/@[0-9a-f]{40}$/.test(after("--from") ?? "")) failures.push(`engines.json ${id}: ${k} needs --from ending in @<40 hex commit>`);
      }
      // a row that runs something other than uv writes into the repo and must opt in to the clean-tree gate
      for (const k of ["install", "update"])
        if (argvOk(row[k]) && row[k][0] !== "uv" && row.writesRepo !== true)
          failures.push(`engines.json ${id}: ${k} runs "${row[k][0]}" not uv, so the row needs writesRepo: true`);
    }
    if (row.writesRepo !== undefined && typeof row.writesRepo !== "boolean") failures.push(`engines.json ${id}: writesRepo must be true or false`);
    if (row.pinnedFiles !== undefined) {
      const pf = row.pinnedFiles;
      const goodKey = (x) => typeof x === "string" && !x.startsWith("/") && !x.split("/").includes("..") && !/[\\\x00-\x1f\x7f]/.test(x)
        && ([".claude/skills/speckit-", ".specify/scripts/", ".specify/templates/"].some((g) => x.startsWith(g)) || x === ".specify/workflows/speckit/workflow.yml");
      if (!pf || typeof pf !== "object" || Array.isArray(pf)) failures.push(`engines.json ${id}: pinnedFiles must be an object`);
      else for (const [key, v] of Object.entries(pf)) {
        if (!goodKey(key)) failures.push(`engines.json ${id}: pinnedFiles key "${key}" must be a relative path under .claude/skills/speckit-*, .specify/scripts/ or .specify/templates/, or .specify/workflows/speckit/workflow.yml`);
        if (typeof v !== "string" || !/^[0-9a-f]{64}$/.test(v)) failures.push(`engines.json ${id}: pinnedFiles["${key}"] must be 64 lowercase hex characters`);
      }
    }
    if (row.knownUnpinned !== undefined) {
      const ku = row.knownUnpinned;
      if (!Array.isArray(ku)) failures.push(`engines.json ${id}: knownUnpinned must be an array of repo-relative paths`);
      else for (const x of ku) {
        if (typeof x !== "string" || x.startsWith("/") || x.split("/").includes("..") || /[\\\x00-\x1f\x7f]/.test(x) || !x.startsWith(".specify/"))
          failures.push(`engines.json ${id}: knownUnpinned entry ${JSON.stringify(x)} must be a relative path under .specify/ with no ..`);
        else if (row.pinnedFiles && Object.hasOwn(row.pinnedFiles, x)) failures.push(`engines.json ${id}: knownUnpinned entry "${x}" is also in pinnedFiles`);
      }
    }
    if (row.needs !== undefined) {
      const earlier = reg.engines.slice(0, reg.engines.indexOf(row)).find((r) => r?.id === row.needs);
      if (typeof row.needs !== "string" || !earlier) failures.push(`engines.json ${id}: needs "${row.needs}" must name an earlier row`);
      else if (earlier.owner !== row.owner) failures.push(`engines.json ${id}: needs "${row.needs}" must be a row with the same owner`);
    }
    if (typeof row.default !== "boolean") failures.push(`engines.json ${id}: default must be true or false`);
    if (!row.detect || typeof row.detect !== "object") failures.push(`engines.json ${id}: detect is missing`);
    if (!manual)
      for (const k of ["install", "update"])
        if (!argvOk(row[k])) failures.push(`engines.json ${id}: ${k} must be an array of strings (no shell string)`);
    if (row.marketplace !== undefined) {
      const mk = row.marketplace;
      if (!mk || typeof mk !== "object" || Array.isArray(mk)) failures.push(`engines.json ${id}: marketplace must be an object`);
      else {
        if (typeof mk.name !== "string" || !mk.name) failures.push(`engines.json ${id}: marketplace.name must be a string`);
        if (typeof mk.source !== "string" || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(mk.source))
          failures.push(`engines.json ${id}: marketplace.source must look like owner/repo`);
      }
    }
    if (row.gitExclude !== undefined) {
      const ge = row.gitExclude;
      const goodPath = (x) => typeof x === "string" && x.startsWith(".claude/skills/") && x.split("/").slice(2).some(Boolean)
        && !x.split("/").includes("..") && !/[\\\x00-\x1f\x7f]/.test(x);
      if (!Array.isArray(ge) || ge.length === 0 || ge.some((x) => !goodPath(x)))
        failures.push(`engines.json ${id}: gitExclude must be a non-empty array of relative paths under .claude/skills/ (no leading /, no .., no backslash)`);
    }
    if (row.surface !== undefined) {
      const sf = row.surface;
      if (!sf || typeof sf !== "object" || Array.isArray(sf)) failures.push(`engines.json ${id}: surface must be an object`);
      else {
        for (const k of ["agents", "skills"])
          if (!Number.isInteger(sf[k]) || sf[k] < 0) failures.push(`engines.json ${id}: surface.${k} must be a non-negative integer`);
        if (!sf.tools || typeof sf.tools !== "object" || Array.isArray(sf.tools)
          || Object.values(sf.tools).some((v) => !Array.isArray(v) || v.some((t) => typeof t !== "string")))
          failures.push(`engines.json ${id}: surface.tools must map each agent, skill and command path to an array of strings`);
        if (typeof sf.hooksMcpSha256 !== "string" || !/^[0-9a-f]{64}$/.test(sf.hooksMcpSha256))
          failures.push(`engines.json ${id}: surface.hooksMcpSha256 must be 64 hex characters`);
      }
    }
    if (!Array.isArray(row.bridges) || row.bridges.some((b) => typeof b !== "string")) {
      failures.push(`engines.json ${id}: bridges must be an array of skill slugs`);
      continue;
    }
    for (const b of row.bridges) {
      if (!m.skillSlugs.has(b)) failures.push(`engines.json ${id}: bridge "${b}" is not a skill in this marketplace`);
      covered.add(b);
    }
  }
  for (const b of BRIDGES)
    if (m.skillSlugs.has(b) && !covered.has(b)) failures.push(`bridge ${b} has no row in engines.json`);
  return { failures, warnings };
};

// Read the engine registry for the checks below, which each want it whole rather
// than row by row. A missing or unparseable file is the registry check's finding,
// so these report it once and stop instead of repeating it.
function loadRegistry() {
  const regPath = join(ROOT, "plugins", "pro-core", "registry", "engines.json");
  if (!existsSync(regPath)) return { error: "plugins/pro-core/registry/engines.json missing" };
  try { return { reg: readJSON(regPath) }; }
  catch (e) { return { error: `engines.json: unparseable - ${e.message}` }; }
}
// The engine rows, keyed by id, skipping rows the registry check already reports.
const engineRowsById = (reg) =>
  new Map((Array.isArray(reg.engines) ? reg.engines : [])
    .filter((r) => r && typeof r.id === "string" && r.id)
    .map((r) => [r.id, r]));

// Registry profiles. `/pro-core:pro-dev install` asks which kind of project this is
// and installs that profile's engines, so a profile is a promise about what lands.
// A profile that names an id no row has installs nothing and nobody notices; a
// profile that names a default: true row carries dead weight that rots, because
// defaults install anyway; a row in both a profile's yes list and alwaysAsk gets
// decided twice; and an optional row nobody decides can never be installed at all.
checks.registryProfiles = () => {
  const failures = [], warnings = [];
  const { reg, error } = loadRegistry();
  if (error) { failures.push(error); return { failures, warnings }; }
  if (typeof reg.version !== "number" || reg.version < 6)
    failures.push(`engines.json: version must be a number of at least 6 (prerequisites, profiles and alwaysAsk landed in version 6), found ${JSON.stringify(reg.version)}`);

  const byId = engineRowsById(reg);
  const profiles = reg.profiles;
  if (!Array.isArray(profiles) || !profiles.length) {
    failures.push("engines.json: profiles must be a non-empty array - the install has one question to ask and no answers without it");
    return { failures, warnings };
  }

  const PROFILE_ID = /^[a-z][a-z0-9-]*$/;
  const seen = new Set();
  const decided = new Set();   // optional rows a profile's yes list names
  let defaults = 0, asks = 0;
  for (const [i, p] of profiles.entries()) {
    const id = p && typeof p.id === "string" ? p.id : null;
    if (!id || !PROFILE_ID.test(id)) {
      failures.push(`engines.json profiles[${i}]: needs a string id of lowercase letters, digits and dashes starting with a letter, found ${JSON.stringify(p?.id)}`);
      continue;
    }
    if (seen.has(id)) failures.push(`engines.json profile ${id}: duplicate id - give each profile its own, the install picks one by id`);
    seen.add(id);
    if (typeof p.label !== "string" || !p.label.trim())
      failures.push(`engines.json profile ${id}: label must be a non-empty string - it is the line the install offers`);
    if (typeof p.what !== "string" || !p.what.trim())
      failures.push(`engines.json profile ${id}: what must be a non-empty string - it is how the person tells this profile from the next one`);
    if (p.default === true) defaults++;
    if (p.ask === true) asks++;

    if (!("yes" in p)) {
      if (p.ask !== true)
        failures.push(`engines.json profile ${id}: needs a yes array of engine ids, empty when the profile installs nothing extra; only the ask: true profile may leave it out`);
      continue;
    }
    if (!Array.isArray(p.yes)) {
      failures.push(`engines.json profile ${id}: yes must be an array of engine ids`);
      continue;
    }
    for (const want of p.yes) {
      if (typeof want !== "string" || !want) {
        failures.push(`engines.json profile ${id}: yes holds ${JSON.stringify(want)} - every entry is an engine id string`);
        continue;
      }
      const row = byId.get(want);
      if (!row) {
        failures.push(`engines.json profile ${id}: yes names "${want}", which is no row in engines - fix the id or add the row`);
        continue;
      }
      if (row.default === true)
        failures.push(`engines.json profile ${id}: yes names "${want}", a default: true row that installs anyway - drop it from the profile`);
      else decided.add(want);
    }
  }
  if (defaults !== 1)
    failures.push(`engines.json profiles: ${defaults} carry default: true, exactly one does - that is the profile the install falls back to`);
  if (asks !== 1)
    failures.push(`engines.json profiles: ${asks} carry ask: true, exactly one does - that is the one question per optional engine path`);

  const always = reg.alwaysAsk;
  if (!Array.isArray(always)) {
    failures.push("engines.json: alwaysAsk must be an array of engine ids");
    return { failures, warnings };
  }
  const asked = new Set();
  for (const id of always) {
    if (typeof id !== "string" || !id) {
      failures.push(`engines.json alwaysAsk: holds ${JSON.stringify(id)} - every entry is an engine id string`);
      continue;
    }
    if (asked.has(id)) failures.push(`engines.json alwaysAsk: duplicate id "${id}" - list it once`);
    asked.add(id);
    const row = byId.get(id);
    if (!row) {
      failures.push(`engines.json alwaysAsk: names "${id}", which is no row in engines - fix the id or add the row`);
      continue;
    }
    if (row.default === true)
      failures.push(`engines.json alwaysAsk: names "${id}", a default: true row that installs anyway - drop it from alwaysAsk`);
    const named = profiles.filter((p) => Array.isArray(p?.yes) && p.yes.includes(id)).map((p) => p.id);
    if (named.length)
      failures.push(`engines.json alwaysAsk: "${id}" is also in the yes list of profile ${named.join(", ")} - a row is decided by the profile or asked separately, never both`);
  }
  for (const row of byId.values()) {
    if (row.default === true) continue;
    if (asked.has(row.id) || decided.has(row.id) || PROFILE_EXEMPT_ENGINES.has(row.id)) continue;
    warnings.push(`engines.json ${row.id}: optional and nothing decides it, so /pro-core:pro-dev install will never install it - name it in a profile's yes list, add it to alwaysAsk, or put it in PROFILE_EXEMPT_ENGINES with the reason`);
  }
  return { failures, warnings };
};

// Registry prerequisites. These rows are what `/pro-core:pro-dev install` runs before
// any engine, so each one has to be printable and runnable as written: a label and a
// why the person reads, an https:// docs link they can open, a detect the command can
// test and an install argv it can hand to the OS. The argv runs with no shell, so a
// shell metacharacter in an element means someone wrote a shell line into an argv and
// it would be passed through as a literal argument. A required row with nothing to
// install needs a note, or the command has nothing true to print about it.
checks.registryPrereqs = () => {
  const failures = [], warnings = [];
  const { reg, error } = loadRegistry();
  if (error) { failures.push(error); return { failures, warnings }; }
  const pres = reg.prerequisites;
  if (!Array.isArray(pres) || !pres.length) {
    failures.push("engines.json: prerequisites must be a non-empty array - the install checks these before it touches an engine row");
    return { failures, warnings };
  }

  const PREREQ_ID = /^[a-z][a-z0-9-]*$/;
  const PLATFORMS = new Set(["win32", "darwin", "linux"]);
  const SHELL_META = /[;&|><`$(){}\n]/;
  const seen = new Set();
  for (const [i, row] of pres.entries()) {
    const id = row && typeof row.id === "string" ? row.id : null;
    if (!id || !PREREQ_ID.test(id)) {
      failures.push(`engines.json prerequisites[${i}]: needs a string id of lowercase letters, digits and dashes starting with a letter, found ${JSON.stringify(row?.id)}`);
      continue;
    }
    if (seen.has(id)) failures.push(`engines.json prerequisite ${id}: duplicate id - give each one its own`);
    seen.add(id);
    if (typeof row.label !== "string" || !row.label.trim())
      failures.push(`engines.json prerequisite ${id}: label must be a non-empty string - it is the name the install prints`);
    if (typeof row.why !== "string" || !row.why.trim())
      failures.push(`engines.json prerequisite ${id}: why must be a non-empty string - it is the reason the person is being asked for it`);
    if (typeof row.required !== "boolean")
      failures.push(`engines.json prerequisite ${id}: required must be true or false`);
    if (typeof row.docs !== "string" || !row.docs.startsWith("https://"))
      failures.push(`engines.json prerequisite ${id}: docs must be an https:// URL the person can open, found ${JSON.stringify(row.docs)}`);

    const d = row.detect;
    if (!d || typeof d !== "object" || Array.isArray(d)) {
      failures.push(`engines.json prerequisite ${id}: detect must be an object carrying at least a bin`);
    } else {
      if (typeof d.bin !== "string" || !d.bin)
        failures.push(`engines.json prerequisite ${id}: detect.bin must be a non-empty string - the binary the install looks for on PATH`);
      if ("verify" in d && (!Array.isArray(d.verify) || d.verify.some((x) => typeof x !== "string")))
        failures.push(`engines.json prerequisite ${id}: detect.verify must be an array of strings - the argv the install runs after the bin`);
      if ("expect" in d && typeof d.expect !== "string")
        failures.push(`engines.json prerequisite ${id}: detect.expect must be a string - it is matched against what verify printed`);
      if ("altBin" in d && (!Array.isArray(d.altBin) || d.altBin.some((x) => typeof x !== "string" || !x)))
        failures.push(`engines.json prerequisite ${id}: detect.altBin must be an array of non-empty strings`);
    }

    const ins = row.install;
    if (!ins || typeof ins !== "object" || Array.isArray(ins)) {
      failures.push(`engines.json prerequisite ${id}: install must be an object keyed by platform, empty when pro-dev does not install it`);
    } else {
      for (const [plat, argv] of Object.entries(ins)) {
        if (!PLATFORMS.has(plat)) {
          failures.push(`engines.json prerequisite ${id}: install key "${plat}" is not win32, darwin or linux`);
          continue;
        }
        if (!Array.isArray(argv) || !argv.length || argv.some((x) => typeof x !== "string" || !x)) {
          failures.push(`engines.json prerequisite ${id}: install.${plat} must be a non-empty array of non-empty strings (an argv, never a shell string)`);
          continue;
        }
        if (!PREREQ_INSTALLERS.has(argv[0]))
          failures.push(`engines.json prerequisite ${id}: install.${plat} starts with "${argv[0]}" - only ${[...PREREQ_INSTALLERS].join(", ")} are reviewed, so the install would run something nobody signed off on`);
        for (const el of argv)
          if (SHELL_META.test(el))
            failures.push(`engines.json prerequisite ${id}: install.${plat} element ${JSON.stringify(el)} holds a shell metacharacter - the install runs this argv with no shell, so the character is passed through as a literal argument; split it into argv elements`);
      }
      if (row.required === true && !Object.keys(ins).length && (typeof row.note !== "string" || !row.note.trim()))
        failures.push(`engines.json prerequisite ${id}: required with an empty install, so it needs a non-empty note saying pro-dev does not install it - that note is all the command has to print`);
    }

    if ("manual" in row) {
      const man = row.manual;
      if (!man || typeof man !== "object" || Array.isArray(man)) {
        failures.push(`engines.json prerequisite ${id}: manual must be an object keyed by win32, darwin, linux or all`);
      } else {
        for (const [plat, steps] of Object.entries(man)) {
          if (!PLATFORMS.has(plat) && plat !== "all")
            failures.push(`engines.json prerequisite ${id}: manual key "${plat}" is not win32, darwin, linux or all`);
          if (!Array.isArray(steps) || !steps.length || steps.some((x) => typeof x !== "string" || !x))
            failures.push(`engines.json prerequisite ${id}: manual.${plat} must be a non-empty array of non-empty strings - each one a step the person performs`);
        }
      }
    }
  }
  return { failures, warnings };
};

// Upstream pins. A skills-cli row installs third-party skills straight into the
// person's repo, so `/pro-core:pro-dev update` must land the same bytes it landed
// last time. An owner/repo shorthand or a branch in the tree/ position tracks the
// default branch instead: the next-skills row sat on tree/canary/skills for months
// and pulled whatever Vercel had merged. An update argv that resolves to a different
// source than install defeats the pin from the other end. A note that does not name
// the sha leaves a reviewer with no way to tell which commit they are raising.
//
// The -s/--skill comparison catches the break that hid in the owl row: it asked for
// six skills, two of which (screen-critique and perception-laws) are this repo's own
// aggregating forks and no upstream skill at all. The CLI exited 0 having copied
// four, detect.all still named six, so detect could never pass and the install
// reinstalled the row on every run with nothing to show. A detect entry naming a
// skill the install never asks for is that same mistake, offline and visible.
checks.enginePins = () => {
  const failures = [], warnings = [];
  const { reg, error } = loadRegistry();
  if (error) { failures.push(error); return { failures, warnings }; }

  const GH_PIN = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/tree\/[0-9a-f]{40}(\/.*)?$/;
  const SHORTHAND = /^[\w.-]+\/[\w.-]+$/;
  const EXACT_NPM_VERSION = /^[@\w][\w.@/-]*@\d+\.\d+\.\d+$/;
  // the source is the first argv element that is a GitHub URL or an owner/repo shorthand
  const sourceOf = (argv) => argv.find((x) =>
    typeof x === "string" && !x.startsWith("-") && (x.startsWith("https://github.com/") || SHORTHAND.test(x)));
  // the names after -s / --skill, which consume every following non-flag element
  const skillFilter = (argv) => {
    const i = argv.findIndex((x) => x === "-s" || x === "--skill");
    if (i < 0) return null;
    const names = [];
    for (const x of argv.slice(i + 1)) {
      if (typeof x !== "string" || x.startsWith("-")) break;
      names.push(x);
    }
    return names;
  };
  const argvOf = (row, k) => (Array.isArray(row[k]) ? row[k].filter((x) => typeof x === "string") : []);

  for (const row of engineRowsById(reg).values()) {
    const id = row.id;
    if (row.kind === "skills-cli") {
      const src = {};
      for (const k of ["install", "update"]) {
        const found = sourceOf(argvOf(row, k));
        if (!found) {
          failures.push(`engines.json ${id}: ${k} names no source - a skills-cli row installs from an https://github.com/<owner>/<repo>/tree/<40 hex commit> URL`);
          continue;
        }
        src[k] = found;
        if (!found.startsWith("https://github.com/")) {
          failures.push(`engines.json ${id}: ${k} source "${found}" is an owner/repo shorthand, which tracks the default branch, so /pro-core:pro-dev update pulls unreviewed upstream changes - use https://github.com/${found}/tree/<40 hex commit>`);
          continue;
        }
        if (!GH_PIN.test(found))
          failures.push(`engines.json ${id}: ${k} source "${found}" is not pinned - the tree/ position must hold a 40-character commit sha, never a branch name like canary, main or HEAD`);
      }
      if (src.install && src.update && src.install !== src.update)
        failures.push(`engines.json ${id}: install reads "${src.install}" but update reads "${src.update}" - an update that moves off the pin defeats it, so pin both to one source`);
      const sha = (src.install ?? src.update ?? "").match(/\/tree\/([0-9a-f]{40})/)?.[1];
      if (sha) {
        const short = sha.slice(0, 7);
        if (typeof row.note !== "string" || !row.note.includes(short))
          failures.push(`engines.json ${id}: note never mentions the pinned commit ${short} - the note is where a reviewer learns which commit they are raising, so say "Pinned to commit ${short}" in it`);
      }
    }

    if (row.kind === "npx") {
      if (!argvOf(row, "install").some((x) => EXACT_NPM_VERSION.test(x)))
        failures.push(`engines.json ${id}: install names no exact version - an npx row needs <package>@<x.y.z> or it tracks npm latest and an install stops being reproducible`);
    }

    if (row.kind === "skills-cli" || row.kind === "npx") {
      for (const k of ["install", "update"]) {
        const names = skillFilter(argvOf(row, k));
        // no -s filter installs everything upstream ships, so there is nothing to compare
        if (!names || !names.length || names.includes("*")) continue;
        const want = new Set(names.map((n) => `skills/${n}/SKILL.md`));
        const all = Array.isArray(row.detect?.all) ? row.detect.all : [];
        for (const entry of all) {
          const file = entry?.file;
          if (typeof file !== "string") continue; // a malformed detect entry is the registry check's finding
          if (!want.has(file))
            failures.push(`engines.json ${id}: detect.all names "${file}" but ${k} asks only for ${names.join(", ")} - that entry can never appear, so detect never passes and the row reinstalls on every run; add the skill to ${k} or drop the detect entry`);
        }
      }
    }
  }
  return { failures, warnings };
};

// installers: every registry owner ships /<plugin>:install and its own copy of
// scripts/pro-dev-owner.py, and the command stays inside the owner script
const INSTALL_RELAY_SENTENCE = "If that line is not `pro-core <version> at <path>` followed by status JSON, relay the output exactly as printed and stop; never run the fix line, `claude plugin` or any other pro-core script yourself.";
checks.installers = (m) => {
  const failures = [], warnings = [];
  const regPath = join(ROOT, "plugins", "pro-core", "registry", "engines.json");
  let reg;
  try { reg = readJSON(regPath); } catch { return { failures: ["engines.json missing or unparseable (see the registry check)"], warnings }; }
  const rows = Array.isArray(reg.engines) ? reg.engines.filter((r) => r && typeof r.id === "string") : [];
  const owners = [...new Set(rows.map((r) => r.owner).filter((o) => typeof o === "string"))];
  const rowOwner = new Map(rows.map((r) => [r.id, r.owner]));
  const byName = new Map(m.plugins.map((p) => [p.name, p]));
  const allowed = ["status", "answer"].flatMap((verb) => [
    `Bash(python3 \${CLAUDE_PLUGIN_ROOT}/scripts/pro-dev-owner.py ${verb}*)`,
    `Bash(python3 "\${CLAUDE_PLUGIN_ROOT}/scripts/pro-dev-owner.py" ${verb}*)`,
  ]);
  const scripts = [];
  for (const p of m.plugins) {
    const sp = join(p.dir, "scripts", "pro-dev-owner.py");
    if (existsSync(sp)) scripts.push({ plugin: p.name, path: sp, bytes: readFileSync(sp) });
  }
  for (const owner of owners) {
    if (owner === "pro-core") continue; // /pro-dev is pro-core's own installer (ADR-0018)
    const p = byName.get(owner);
    if (!p) continue; // the registry check reports an owner that is not a plugin
    const missing = [];
    const cmdPath = join(p.dir, "commands", "install.md");
    if (!existsSync(cmdPath)) missing.push("commands/install.md");
    if (!existsSync(join(p.dir, "scripts", "pro-dev-owner.py"))) missing.push("scripts/pro-dev-owner.py");
    const deps = Array.isArray(p.manifest?.dependencies) ? p.manifest.dependencies : [];
    // a pro-core dependency would re-enable a pro-core the person disabled
    if (deps.some((d) => d && (d === "pro-core" || d.name === "pro-core")))
      failures.push(`installer ${owner}: declares a pro-core dependency, which re-enables a pro-core the person disabled; the installer checks for pro-core instead`);
    if (missing.length) failures.push(`installer ${owner}: owns registry rows but is missing ${missing.join(", ")}`);
    if (!existsSync(cmdPath)) continue;
    const text = readFileSync(cmdPath, "utf8");
    const head = text.startsWith("---\n") ? text.slice(4).split("\n---\n")[0] : "";
    const body = text.startsWith("---\n") ? text.slice(4).split("\n---\n").slice(1).join("\n---\n") : text;
    const lines = head.split("\n");
    const at = lines.findIndex((l) => /^allowed-tools:\s*$/.test(l));
    const got = [];
    if (at >= 0) {
      for (const l of lines.slice(at + 1)) {
        const mm = l.match(/^\s+-\s+(.*)$/);
        if (!mm) break;
        let v = mm[1].trim();
        if (v.startsWith('"')) { try { v = JSON.parse(v); } catch { /* keep raw */ } }
        else if (v.startsWith("'") && v.endsWith("'")) v = v.slice(1, -1);
        got.push(v);
      }
    }
    if (at < 0 || got.length !== allowed.length || allowed.some((a) => !got.includes(a)))
      failures.push(`installer ${owner}: commands/install.md allowed-tools must be exactly ${allowed.join(" | ")}${got.length ? `; found ${got.join(" | ")}` : ""}`);
    if (/pro-dev\.py/.test(body)) failures.push(`installer ${owner}: commands/install.md names pro-dev.py; it runs only scripts/pro-dev-owner.py`);
    if (/--owner/.test(body)) failures.push(`installer ${owner}: commands/install.md passes --owner; the owner script adds it`);
    if (!body.includes(INSTALL_RELAY_SENTENCE)) failures.push(`installer ${owner}: commands/install.md lacks the relay-and-stop sentence: ${INSTALL_RELAY_SENTENCE}`);
    for (const mm of body.matchAll(/\brun ([A-Za-z0-9][A-Za-z0-9._-]*)/g)) {
      const o = rowOwner.get(mm[1]);
      if (o && o !== owner) failures.push(`installer ${owner}: commands/install.md names "run ${mm[1]}", a row owned by ${o}`);
    }
  }
  const ownerSet = new Set(owners);
  for (const s of scripts)
    if (!ownerSet.has(s.plugin)) failures.push(`installer ${s.plugin}: ships scripts/pro-dev-owner.py but owns no registry row`);
  const ref = scripts.find((s) => s.plugin === "pro-nextjs") ?? scripts[0];
  for (const s of scripts)
    if (s !== ref && !s.bytes.equals(ref.bytes)) failures.push(`installer ${s.plugin}: scripts/pro-dev-owner.py differs from ${ref.plugin}'s copy`);
  return { failures, warnings };
};

// spec-method files: every plugins/*/sdlc-method.json is valid JSON of the shape methods.py reads
checks.methods = () => {
  const failures = [], warnings = [];
  for (const d of readdirSync(PLUGINS_DIR)) {
    const f = join(PLUGINS_DIR, d, "sdlc-method.json");
    if (!existsSync(f)) continue;
    const tag = `${d}/sdlc-method.json`;
    let j;
    try { j = readJSON(f); }
    catch (e) { failures.push(`${tag}: unparseable - ${e.message}`); continue; }
    if (!j || typeof j !== "object" || Array.isArray(j)) { failures.push(`${tag}: must be an object`); continue; }
    if (typeof j.method !== "string" || !j.method) failures.push(`${tag}: method must be a string`);
    if (j.requires !== null && !(typeof j.requires === "string" && /^[^@\s]+@[^@\s]+$/.test(j.requires)))
      failures.push(`${tag}: requires must be null or a name@marketplace string`);
    if (!Array.isArray(j.handoffs)) { failures.push(`${tag}: handoffs must be an array`); continue; }
    j.handoffs.forEach((h, i) => {
      if (!h || typeof h !== "object") { failures.push(`${tag}: handoffs[${i}] must be an object`); return; }
      if (!["intent", "spec", "plan", "review"].includes(h.stage)) failures.push(`${tag}: handoffs[${i}].stage must be intent, spec, plan or review`);
      if (typeof h.when !== "string") failures.push(`${tag}: handoffs[${i}].when must be a string`);
      if (typeof h.offer !== "string" || !h.offer.startsWith("/")) failures.push(`${tag}: handoffs[${i}].offer must be a string starting with /`);
    });
  }
  // behaviour: tests/methods.mjs is a standalone script (non-zero exit on a failed case),
  // so it runs as a child process and its FAIL lines are surfaced.
  const r = spawnSync(process.execPath, [join(ROOT, "tests", "methods.mjs")], { encoding: "utf8" });
  const out = r.stdout ?? "";
  if (/^skipped:/m.test(out)) { warnings.push(`methods cases skipped - ${out.trim()}`); return { failures, warnings }; }
  if (r.status !== 0) {
    const bad = out.split("\n").filter((l) => /FAIL/.test(l));
    if (bad.length) for (const l of bad) failures.push(`methods ${l.trim()}`);
    else failures.push(`tests/methods.mjs exited ${r.status}: ${(r.stderr ?? "").trim().slice(0, 200)}`);
  }
  return { failures, warnings };
};

// pro-egm's scripts/goldfish.py: case table in tests/goldfish.mjs
checks.goldfish = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runGoldfishCases();
  if (skipped) {
    warnings.push(`goldfish cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) {
    failures.push("tests/goldfish.mjs produced no cases to run");
    return { failures, warnings };
  }
  for (const r of results) if (!r.ok) failures.push(`goldfish ${r.id}: ${r.detail}`);
  return { failures, warnings };
};

// Plugin evals (plugins/<p>/evals): the cases `claude plugin eval` runs. Static shape only;
// running them spends tokens and is left to the eval workflow.
checks["evals"] = (m) => {
  const failures = [], warnings = [];
  const unq = (v) => String(v).trim().replace(/^(["'])(.*)\1$/, "$2");
  for (const p of m.plugins) {
    const declared = p.manifest && p.manifest.experimental && p.manifest.experimental.evals;
    const defaultDir = join(p.dir, "evals");
    if (!declared) {
      const cases = isDir(defaultDir) ? listDirs(defaultDir).filter((c) => c !== "results") : [];
      if (cases.length) failures.push(`${p.name}: has evals/ cases but no experimental.evals in .claude-plugin/plugin.json`);
      continue;
    }
    const evalsDir = join(p.dir, String(declared));
    if (!isDir(evalsDir)) { failures.push(`${p.name}: experimental.evals "${declared}" is not a directory`); continue; }
    const cases = listDirs(evalsDir).filter((c) => c !== "results");
    if (!cases.length) warnings.push(`${p.name}: evals directory has no cases`);
    for (const c of cases) {
      const tag = `${p.name}/evals/${c}`;
      const promptPath = join(evalsDir, c, "prompt.md");
      if (!existsSync(promptPath)) { failures.push(`${tag}: missing prompt.md`); continue; }
      const text = readFileSync(promptPath, "utf8");
      const { keys, body } = parseFrontmatter(text);
      if (!keys.length) failures.push(`${tag}: prompt.md has no frontmatter`);
      if (!body.trim()) failures.push(`${tag}: prompt.md has no body`);
      const gdir = join(evalsDir, c, "graders");
      const graders = isDir(gdir) ? readdirSync(gdir).filter((f) => f.endsWith(".md")) : [];
      if (!graders.length) failures.push(`${tag}: no graders/*.md`);
      for (const g of graders) {
        const { data } = parseFrontmatter(readFileSync(join(gdir, g), "utf8"));
        const gt = `${tag}/graders/${g}`;
        const type = data.type && unq(data.type);
        if (!["tool_used", "regex", "llm"].includes(type)) { failures.push(`${gt}: type "${type}" is not tool_used, regex or llm`); continue; }
        const pat = type === "regex" ? data.pattern : type === "tool_used" ? data.input_match : undefined;
        if (type === "regex" && !pat) failures.push(`${gt}: regex grader has no pattern`);
        if (pat) {
          try { new RegExp(unq(pat)); } catch (e) { failures.push(`${gt}: ${type === "regex" ? "pattern" : "input_match"} does not compile (${e.message})`); }
        }
        if (type === "tool_used" && !data.tool) failures.push(`${gt}: tool_used grader has no tool`);
      }
    }
  }
  return { failures, warnings };
};

// Component coverage: every skill, command, agent and hook in the workflow plugins needs
// an eval case tagged for it (prompt.md `tags: [<kind>:<name>]`), unless it is listed with
// a reason in tests/cases/components-uncovered.json. A listed entry that is now covered or
// gone fails, so the list only shrinks.
checks["component-coverage"] = (m) => {
  const failures = [], warnings = [];
  const listPath = join(ROOT, "tests", "cases", "components-uncovered.json");
  let listed = [];
  if (!existsSync(listPath)) failures.push("tests/cases/components-uncovered.json missing");
  else {
    try { listed = JSON.parse(readFileSync(listPath, "utf8")); }
    catch (e) { failures.push(`tests/cases/components-uncovered.json: ${e.message}`); }
  }
  for (const e of listed)
    if (!e || typeof e.id !== "string" || !e.reason) failures.push(`components-uncovered.json: entry needs id and reason - ${JSON.stringify(e)}`);
  const byPlugin = new Map();
  for (const e of listed) {
    const i = String(e && e.id).indexOf("/");
    if (i < 0) { failures.push(`components-uncovered.json: id "${e && e.id}" is not <plugin>/<kind>:<name>`); continue; }
    const pl = e.id.slice(0, i);
    if (!byPlugin.has(pl)) byPlugin.set(pl, []);
    byPlugin.get(pl).push(e.id.slice(i + 1));
  }
  for (const pl of byPlugin.keys())
    if (!WORKFLOW_PLUGINS.includes(pl)) failures.push(`components-uncovered.json: ${pl} is not a workflow plugin`);
  for (const name of WORKFLOW_PLUGINS) {
    const p = m.plugins.find((x) => x.name === name);
    if (!p) { failures.push(`workflow plugin ${name} not found`); continue; }
    const declared = p.manifest && p.manifest.experimental && p.manifest.experimental.evals;
    const { missing, stale } = coverageDiff(
      listComponents(p.dir),
      listCaseTags(p.dir, declared ? String(declared) : "evals"),
      byPlugin.get(name) || []
    );
    for (const c of missing) failures.push(`${name}/${c} has no eval case tagged for it; add a case with tags: [${c}] or list it in tests/cases/components-uncovered.json`);
    for (const c of stale) failures.push(`tests/cases/components-uncovered.json lists ${name}/${c} but it is now covered or no longer exists; remove the stale entry`);
  }
  return { failures, warnings };
};

// pro-core's /pro-dev script and nudge hook: case table in tests/pro-dev.mjs, run
// with a fake claude and npx on PATH and a temp HOME. A missing python3 or git is a
// warning-level skip.
checks["pro-dev"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runProDevCases();
  if (skipped) {
    warnings.push(`pro-dev cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) {
    failures.push("tests/pro-dev.mjs produced no cases to run");
    return { failures, warnings };
  }
  for (const r of results) if (!r.ok) failures.push(`pro-dev ${r.id}: ${r.detail}`);
  return { failures, warnings };
};

// pro-ai-sdlc hook behaviour. protect-tests, plan-sync and production-gate ship in
// warn mode, so a hook that crashes or blocks on a bad payload is the failure to
// catch. The case table lives in tests/sdlc-hooks.mjs.
checks["sdlc-hooks"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runSdlcHookCases();
  if (skipped) {
    warnings.push(`sdlc hook cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) failures.push("tests/sdlc-hooks.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`sdlc hook ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// pro-ai-sdlc /execute scripts. execute-gate.py decides whether a plan may be built
// and copy-env.py moves secrets between checkouts, so a gate that lets a draft
// through or a copy that leaks a value or lands unignored is the failure to catch.
// The case table lives in tests/execute.mjs.
checks["execute-scripts"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runExecuteCases();
  if (skipped) {
    warnings.push(`execute script cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) failures.push("tests/execute.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`execute ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// cleanup-merged.py removes worktrees and branches after a merge, so a removal of dirty work,
// of an open PR's base or of anything still unmerged is the failure to catch. The case table
// lives in tests/cleanup.mjs, which also checks the copies in the plugins match pro-core's.
checks["cleanup-scripts"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runCleanupCases();
  if (skipped) {
    warnings.push(`cleanup script cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) failures.push("tests/cleanup.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`cleanup ${r.id}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// pro-ai-sdlc factory.py, the host side of the software factory. It picks the intent,
// verifies each PR on a head it fetched itself and merges, so a check that passes what it
// should stop is the failure to catch. The case table lives in tests/factory.mjs.
checks["factory-scripts"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runFactoryCases();
  if (skipped) {
    warnings.push(`factory script cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) failures.push("tests/factory.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`factory ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// Change ids (ADR-0026, intent/2026-11-07-traceable-ids spec-m1 R13 to R16): with intent/project.json
// every intent carries a well-formed id with the repo's shortcode, no two share one, an id-named
// folder carries its own id and its spec, plan and capability map agree. Without the file it passes
// with one warning. It also runs the ids.py case table in tests/ids.mjs and checks that /auto
// names both folder shapes.
checks["change-ids"] = () => {
  const { failures, warnings } = changeIdProblems(ROOT);
  const auto = join(ROOT, "plugins", "pro-ai-sdlc", "commands", "auto.md");
  const autoText = existsSync(auto) ? readFileSync(auto, "utf8") : "";
  for (const a of ["`intent/<YYYY-MM-DD>-<slug>`", "`intent/<ID>-<slug>`", "without its date or id prefix"])
    if (!autoText.includes(a)) failures.push(`plugins/pro-ai-sdlc/commands/auto.md does not name ${a}`);
  const { skipped, results } = runIdsCases();
  if (skipped) warnings.push(`ids.py cases skipped - ${skipped}`);
  else if (!results.length) failures.push("tests/ids.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`ids ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// demo/factory/new-demo.sh and remove-demo.sh build and clean up a factory demo. The
// removal must never delete a GitHub repo or touch a checkout whose origin is not the named
// repo. The case table lives in tests/demo-kit.mjs.
checks["demo-kit"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runDemoKitCases();
  if (skipped) {
    warnings.push(`demo kit cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) failures.push("tests/demo-kit.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`demo-kit ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// pro-quality Stop hook behaviour. user-validation.py nudges by default and blocks
// only on request, so a hook that fires outside the repo or crashes on a bad
// payload is the failure to catch. The case table lives in tests/quality-hooks.mjs.
checks["quality-hooks"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runQualityHookCases();
  if (skipped) {
    warnings.push(`quality hook cases skipped - ${skipped}`);
    return { failures, warnings };
  }
  if (!results.length) failures.push("tests/quality-hooks.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`quality hook ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// pro-ship hooks and pr-check cases (plan step 16). Each runner returns { skipped, results }.
checks["ship-hooks"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runShipHookCases();
  if (skipped) { warnings.push(`ship hook cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/ship-hooks.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`ship hook ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

checks["ship-check"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runShipCheckCases();
  if (skipped) { warnings.push(`ship check cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/ship-check.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`ship check ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

checks["ship-preflight"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runShipPreflightCases();
  if (skipped) { warnings.push(`ship preflight cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/ship-preflight.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`ship preflight ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// ship-deploy: the pro-ship deploy record (docs/loop-records.md) (cases in tests/ship-deploy.mjs, ADR-0023).
checks["ship-deploy"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runShipDeployCases();
  if (skipped) { warnings.push(`ship deploy cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/ship-deploy.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`ship deploy ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// ship-version: the release version proposal (cases in tests/ship-version.mjs, ADR-0025).
checks["ship-version"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runShipVersionCases();
  if (skipped) { warnings.push(`ship version cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/ship-version.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`ship version ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// format-hook: pro-quality's format-on-edit hook (cases in tests/format-hook.mjs, ADR-0023).
checks["format-hook"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runFormatHookCases();
  if (skipped) { warnings.push(`format hook cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/format-hook.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`format hook ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// sdlc-egm: pro-ai-sdlc-egm's level rule for briefs and designs, the design file's reviews and approvals,
// the design check in the build gate and the runner's open findings check (cases in tests/sdlc-egm.mjs, ADR-0029).
checks["sdlc-egm"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runSdlcEgmCases();
  if (skipped) { warnings.push(`sdlc-egm cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/sdlc-egm.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`sdlc-egm ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// methodology: each SDLC plugin's sdlc-methodology.json fits its schema and names real commands and a status script,
// and sdlc-status.py prints schema-valid JSON at every stage of a change (cases in tests/methodology.mjs, docs/methodology-manifest.md).
checks["methodology"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runMethodologyCases();
  if (skipped) { warnings.push(`methodology cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/methodology.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`methodology ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// incident: pro-ai-sdlc's incident record and credential check (cases in tests/incident.mjs, ADR-0023).
checks["incident"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runIncidentCases();
  if (skipped) { warnings.push(`incident cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/incident.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`incident ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// lessons: pro-ai-sdlc's review lessons, including the scoped tools of /review (cases in tests/lessons.mjs, ADR-0023).
checks["lessons"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runLessonsCases();
  if (skipped) { warnings.push(`lessons cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/lessons.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`lessons ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// visual: pro-ai-sdlc's visual check of UI steps (cases in tests/visual.mjs, ADR-0023).
checks["visual"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runVisualCases();
  if (skipped) { warnings.push(`visual cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/visual.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`visual ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// required-docs: the pro-quality required-set script (cases in tests/required-docs.mjs) and the
// contract between it, the three pro-ai-sdlc templates, /pro-dev install and the pr-check skill
// (ADR-0020).
checks["required-docs"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runRequiredDocsCases();
  if (skipped) warnings.push(`required-docs cases skipped - ${skipped}`);
  else {
    if (!results.length) failures.push("tests/required-docs.mjs produced no cases to run");
    for (const r of results) if (!r.ok) failures.push(`required-docs ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  }
  const tdir = join(ROOT, "plugins", "pro-ai-sdlc", "templates");
  const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null);
  for (const t of ["README.md", "ARCHITECTURE.md", "PRODUCT.md"]) {
    const body = read(join(tdir, t));
    if (body === null) { failures.push(`required-docs: plugins/pro-ai-sdlc/templates/${t} is missing`); continue; }
    if (body.split("\n").length >= 60) failures.push(`required-docs: templates/${t} is 60 lines or more`);
    if (t === "PRODUCT.md") {
      if (!body.split("\n").includes("<!-- impeccable:product-schema 1 -->")) failures.push("required-docs: templates/PRODUCT.md lacks the line <!-- impeccable:product-schema 1 -->");
      const heads = ["Platform", "Users", "Product Purpose", "Positioning", "Operating Context", "Capabilities and Constraints", "Brand Commitments", "Evidence on Hand", "Product Principles", "Accessibility & Inclusion"];
      let at = -1;
      for (const h of heads) {
        const i = body.indexOf(`\n## ${h}\n`);
        if (i < 0) { failures.push(`required-docs: templates/PRODUCT.md lacks the heading ## ${h}`); break; }
        if (i < at) { failures.push(`required-docs: templates/PRODUCT.md has ## ${h} out of order`); break; }
        at = i;
      }
    }
    if (t === "ARCHITECTURE.md" && !body.split("\n").includes("## Twelve-factor")) failures.push("required-docs: templates/ARCHITECTURE.md lacks the line ## Twelve-factor");
  }
  const proDev = read(join(ROOT, "plugins", "pro-core", "commands", "pro-dev.md")) || "";
  for (const needle of ["required-docs.py", "templates/README.md", "templates/ARCHITECTURE.md", "templates/PRODUCT.md"]) {
    if (!proDev.includes(needle)) failures.push(`required-docs: plugins/pro-core/commands/pro-dev.md does not contain ${needle}`);
  }
  const prCheck = read(join(ROOT, "plugins", "pro-ship", "skills", "pr-check", "SKILL.md")) || "";
  for (const needle of ["required-docs.py", "Should-fix"]) {
    if (!prCheck.includes(needle)) failures.push(`required-docs: plugins/pro-ship/skills/pr-check/SKILL.md does not contain ${needle}`);
  }
  return { failures, warnings };
};

// agent-twins: the Codex .toml twin of pro-quality's code-reviewer carries the same instructions as
// the .md, because the Codex runner sends the .toml text as the reviewer's instructions (ADR-0018).
checks["agent-twins"] = () => {
  const failures = [], warnings = [];
  const mdPath = join(ROOT, "plugins", "pro-quality", "agents", "code-reviewer.md");
  const tomlPath = join(ROOT, "plugins", "pro-quality", ".codex-plugin", "agents", "code-reviewer.toml");
  if (!existsSync(mdPath) || !existsSync(tomlPath)) { failures.push("agent-twins: code-reviewer.md or its .toml twin is missing"); return { failures, warnings }; }
  const md = readFileSync(mdPath, "utf8");
  const mm = md.match(/^---\n[\s\S]*?\n---\n([\s\S]*)$/);
  const tm = readFileSync(tomlPath, "utf8").match(/developer_instructions = """\n?([\s\S]*?)"""/);
  if (!mm) failures.push("agent-twins: code-reviewer.md has no frontmatter block");
  if (!tm) failures.push("agent-twins: code-reviewer.toml has no developer_instructions block");
  if (tm && tm[1].includes("\\")) failures.push("agent-twins: the .toml developer_instructions holds a backslash, which tomllib processes as an escape, so the runner would send different text than the .md body");
  if (mm && tm) {
    const a = mm[1].trim().split("\n"), b = tm[1].trim().split("\n");
    const at = a.findIndex((l, i) => l !== b[i]);
    if (at >= 0 || a.length !== b.length) failures.push(`agent-twins: the .md body and the .toml developer_instructions differ at body line ${(at >= 0 ? at : Math.min(a.length, b.length)) + 1}`);
  }
  return { failures, warnings };
};

checks["codex-run"] = () => {
  const failures = [], warnings = [];
  const { skipped, results } = runCodexRunCases();
  if (skipped) { warnings.push(`codex-run cases skipped - ${skipped}`); return { failures, warnings }; }
  if (!results.length) failures.push("tests/codex-run.mjs produced no cases to run");
  for (const r of results) if (!r.ok) failures.push(`codex-run ${r.id}: expected ${r.expect}${r.reason ? ` - ${r.reason}` : ""}`);
  return { failures, warnings };
};

// One stamp, two readers: pro-ship's pr-gate and pro-security's push gate must each
// give the verdict expect.json records for every fixture in tests/fixtures/pr-check-stamp.
checks["stamp-contract"] = () => {
  const failures = [], warnings = [];
  const fixDir = join(ROOT, "tests", "fixtures", "pr-check-stamp");
  const expected = JSON.parse(readFileSync(join(fixDir, "expect.json"), "utf8"));
  const names = Object.keys(expected);
  const files = readdirSync(fixDir).filter((f) => f.endsWith(".json") && f !== "expect.json");
  for (const f of files) if (!expected[f]) failures.push(`fixture ${f} is not listed in expect.json`);
  for (const n of names) if (!files.includes(n)) failures.push(`expect.json lists ${n} but the fixture file is missing`);
  const ship = runShipHookCases();
  const sec = runSecurityHookCases();
  if (ship.skipped || sec.skipped) {
    warnings.push(`stamp contract skipped - ${ship.skipped || sec.skipped}`);
    return { failures, warnings };
  }
  for (const n of names) {
    const a = ship.results.find((r) => r.id === `x:${n}`);
    const b = sec.results.find((r) => r.id === `push-gate/stamp-fixture-${n.replace(/\.json$/, "")}`);
    if (!a) failures.push(`pr-gate produced no verdict for ${n}`);
    else if (!a.ok) failures.push(`pr-gate verdict for ${n} differs from expect.json (expected ${a.expect})${a.reason ? ` - ${a.reason}` : ""}`);
    if (!b) failures.push(`push gate produced no verdict for ${n}`);
    else if (!b.ok) failures.push(`push gate verdict for ${n} differs from expect.json (expected ${b.expect}, got ${b.actual})`);
  }
  return { failures, warnings };
};

// The reviewer's model (intent/2026-11-07-reaching-done spec-m2): pr-check.py and ship.py in pro-ship
// and reviewmodel.py in pro-ai-sdlc each carry the block that reads `## Review model` and the PR marker, because plugins
// do not import each other. The copies must be byte for byte the same and each must give the answers
// tests/fixtures/review-model/cases.json records. factory.py and lessons.py import reviewmodel.py.
checks["review-model"] = () => {
  const failures = [], warnings = [];
  const copies = ["plugins/pro-ship/scripts/pr-check.py", "plugins/pro-ship/scripts/ship.py", "plugins/pro-ai-sdlc/scripts/reviewmodel.py"];
  const blocks = copies.map((f) => {
    const text = existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), "utf8") : null;
    if (text === null) { failures.push(`${f} missing`); return null; }
    const m = text.match(/^# --- review model: begin[^\n]*\n[\s\S]*?^# --- review model: end[^\n]*$/m);
    if (!m) failures.push(`${f} has no review model block between its begin and end lines`);
    return m ? m[0] : null;
  });
  for (let i = 1; i < copies.length; i++)
    if (blocks[0] !== null && blocks[i] !== null && blocks[i] !== blocks[0]) failures.push(`${copies[i]}: the review model block differs from ${copies[0]}; change every copy in one commit`);
  for (const f of ["plugins/pro-ai-sdlc/scripts/factory.py", "plugins/pro-ai-sdlc/scripts/lessons.py"]) {
    const text = existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), "utf8") : "";
    if (!/^import reviewmodel\b/m.test(text)) failures.push(`${f} does not import reviewmodel`);
  }
  if (spawnSync("python3", ["--version"], { stdio: "ignore" }).error) { warnings.push("review-model fixture run skipped - python3 not found"); return { failures, warnings }; }
  const harness = `
import importlib.util, json, os, sys, tempfile
cases = json.load(open(sys.argv[1]))
out = {}
for path in sys.argv[2:]:
    spec = importlib.util.spec_from_file_location("rm_copy_%d" % len(out), path)
    mod = importlib.util.module_from_spec(spec)
    sys.path.insert(0, os.path.dirname(path))
    spec.loader.exec_module(mod)
    res = {"family": [mod.family(m) for m, _ in cases["family"]],
           "parse": [mod.parse_review_model(t) for t, _ in cases["parse"]],
           "model_ok": [mod.model_ok(h, m, r) for h, m, r, _ in cases["model_ok"]],
           "marker": [list(x.groups()) if (x := mod.MARKER.search(t)) else None for t, _ in cases["marker"]],
           "mode": []}
    for content, _ in cases["mode"]:
        with tempfile.TemporaryDirectory() as d:
            if content is not None:
                open(os.path.join(d, "mode.review-model"), "w").write(content)
            os.environ["CLAUDE_GUARD_DIR"] = d
            res["mode"].append(mod.model_mode())
    out[path] = res
print(json.dumps(out))
`;
  const fixture = join(ROOT, "tests", "fixtures", "review-model", "cases.json");
  const cases = JSON.parse(readFileSync(fixture, "utf8"));
  const r = spawnSync("python3", ["-I", "-c", harness, fixture, ...copies.map((f) => join(ROOT, f))], { encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  let got = null;
  try { got = JSON.parse(r.stdout); } catch { failures.push(`the review model fixture run printed no JSON: ${(r.stderr || "").slice(-300)}`); return { failures, warnings }; }
  for (const f of copies) {
    const res = got[join(ROOT, f)];
    for (const kind of ["family", "parse", "model_ok", "marker", "mode"]) {
      cases[kind].forEach((c, i) => {
        const want = c[c.length - 1];
        if (JSON.stringify(res[kind][i]) !== JSON.stringify(want))
          failures.push(`${f}: ${kind} case ${i + 1} gave ${JSON.stringify(res[kind][i])}, the fixture says ${JSON.stringify(want)}`);
      });
    }
  }
  return { failures, warnings };
};

// One preflight record, many readers: the fixtures, expect.json, docs/ship-preflight.md and
// `ship.py check` must agree. Every cause the page names needs a fixture (missing has none,
// because the runner writes no file; tests/ship-preflight.mjs has a case for it).
checks["preflight-contract"] = () => {
  const failures = [], warnings = [];
  const fixDir = join(ROOT, "tests", "fixtures", "ship-preflight");
  const docPath = join(ROOT, "docs", "ship-preflight.md");
  if (!existsSync(fixDir) || !existsSync(docPath)) {
    if (existsSync(join(ROOT, "plugins", "pro-ship", "scripts", "ship.py"))) failures.push("ship.py exists but docs/ship-preflight.md or tests/fixtures/ship-preflight/ is missing");
    return { failures, warnings };
  }
  const expected = JSON.parse(readFileSync(join(fixDir, "expect.json"), "utf8"));
  const names = Object.keys(expected);
  const files = readdirSync(fixDir).filter((f) => f.endsWith(".json") && f !== "expect.json");
  for (const f of files) if (!expected[f]) failures.push(`fixture ${f} is not listed in expect.json`);
  for (const n of names) if (!files.includes(n)) failures.push(`expect.json lists ${n} but the fixture file is missing`);
  const doc = readFileSync(docPath, "utf8");
  const section = doc.split("## The freshness rule")[1]?.split("\n## ")[0] ?? "";
  const causes = [...section.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]);
  if (causes.join() !== "missing,unreadable,stale,no-go") failures.push(`docs/ship-preflight.md names causes [${causes}], expected missing,unreadable,stale,no-go in that order`);
  for (const c of causes) {
    if (c === "missing") continue;
    if (!names.some((n) => expected[n]?.check === c)) failures.push(`docs/ship-preflight.md names the cause ${c} but no fixture in expect.json gives it`);
  }
  if (!names.some((n) => expected[n]?.check === "fresh")) failures.push("no fixture in expect.json is a fresh GO");
  for (const n of names) {
    const e = expected[n];
    if (![...causes, "fresh"].includes(e.check)) failures.push(`${n}: check ${e.check} is not a cause in docs/ship-preflight.md`);
    if (e.ship_gate !== (e.check === "fresh" ? "allow" : "warn")) failures.push(`${n}: ship_gate ${e.ship_gate} does not follow check ${e.check} (allow when fresh, warn otherwise)`);
    if (typeof e.legal_skip !== "boolean") failures.push(`${n}: legal_skip must be true or false`);
    let rec = null, detail = null;
    try { rec = JSON.parse(readFileSync(join(fixDir, n), "utf8").split("HEAD").join("0".repeat(40)).split("BASE").join("1".repeat(40))); detail = JSON.parse(rec.detail_json); } catch { /* corrupt on purpose */ }
    const skip = e.check === "fresh" && detail?.legal?.status === "done" && detail.legal.verdict !== "Hold" && detail.legal.base === "1".repeat(40);
    if (e.legal_skip !== skip) failures.push(`${n}: legal_skip ${e.legal_skip} disagrees with the record (done, not Hold, base the tagged commit, fresh)`);
    if (rec && typeof rec.detail_json !== "string") failures.push(`${n}: detail_json must be a JSON string`);
  }
  const run = runShipPreflightCases();
  if (run.skipped) { warnings.push(`preflight contract skipped - ${run.skipped}`); return { failures, warnings }; }
  for (const n of names) {
    const r = run.results.find((x) => x.id === `check/${n}`);
    if (!r) failures.push(`ship.py check produced no verdict for ${n}`);
    else if (!r.ok) failures.push(`ship.py check for ${n} differs from expect.json (expected ${r.expect})${r.reason ? ` - ${r.reason}` : ""}`);
  }
  if (!run.results.some((x) => x.id === "check/missing" && x.ok)) failures.push("ship.py check gives no passing verdict for a missing record");
  return { failures, warnings };
};

// names: the repo never names the maintainer or quotes chat, and the upstream's handle
// appears only where its MIT notice or a working link needs it
// (intent/2026-11-01-neutral-repo/spec.md R1, R2, R7, R9). The repo path and other repos
// under the same GitHub owner stay, because installs and links depend on them.
checks["names"] = () => {
  const failures = [], warnings = [];
  const r = spawnSync("git", ["grep", "-I", "-n", "-i", "-E", "jody|brewster|osmani", "--", ".",
    ":!CHANGELOG.md", ":!intent/2026-11-01-neutral-repo", ":!tests/check.mjs"], { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0 && r.status !== 1) {
    warnings.push(`names check skipped - git grep exited ${r.status}`);
    return { failures, warnings };
  }
  const allowed = [/jodybrewster\//gi, /Copyright \(c\) 2025 Addy Osmani/g, /github\.com\/addyosmani\/agent-skills/gi];
  for (const line of (r.stdout || "").split("\n").filter(Boolean)) {
    const m = line.match(/^([^:]+):(\d+):(.*)$/);
    if (!m) continue;
    let text = m[3];
    for (const a of allowed) text = text.replace(a, "");
    if (/jody|brewster|osmani/i.test(text)) failures.push(`${m[1]}:${m[2]} names the maintainer or the upstream author outside a license line or a repo link`);
  }
  return { failures, warnings };
};

// pro-ai-sdlc contract: the whole SDLC works from Claude Code alone, and mieruka
// only reads the plugin. So the templates are plain files at stable paths, each
// stage command reads its template from ${CLAUDE_PLUGIN_ROOT}/templates, and the
// /intent command names every section of the intent template, so a fresh repo with
// only the plugin produces intent/<date>-<slug>/intent.md with all of them.
// (A live run of /intent needs a model; this proves the file contract it follows.)
checks["sdlc-contract"] = () => {
  const failures = [], warnings = [];
  const dir = join(ROOT, "plugins", "pro-ai-sdlc");
  if (!isDir(dir)) return { failures, warnings };
  const read = (p) => (existsSync(join(dir, p)) ? readFileSync(join(dir, p), "utf8") : null);
  for (const t of ["intent.md", "spec.md", "plan.md", "REVIEW.md"])
    if (read(`templates/${t}`) === null) failures.push(`pro-ai-sdlc: templates/${t} missing`);
  const intentT = read("templates/intent.md") ?? "";
  const sections = [...intentT.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  const want = ["Problem", "Proposed outcome", "Affected users and systems", "Constraints", "Out of scope", "Success looks like", "Open questions", "Evidence"];
  for (const w of want) if (!sections.includes(w)) failures.push(`pro-ai-sdlc: templates/intent.md lacks section "${w}"`);
  const fm = intentT.split("---")[1] ?? "";
  for (const k of ["kind:", "risk:", "status:", "source:"]) if (!fm.includes(k)) failures.push(`pro-ai-sdlc: templates/intent.md frontmatter lacks ${k}`);
  const intentC = read("commands/intent.md") ?? "";
  if (!intentC.includes("${CLAUDE_PLUGIN_ROOT}/templates/intent.md")) failures.push("pro-ai-sdlc: /intent does not read templates/intent.md");
  if (!/intent\/<YYYY-MM-DD>-<slug>\/intent\.md/.test(intentC)) failures.push("pro-ai-sdlc: /intent does not name intent/<date>-<slug>/intent.md");
  for (const w of want) if (!intentC.toLowerCase().includes(w.toLowerCase())) failures.push(`pro-ai-sdlc: /intent does not mention section "${w}"`);
  // mieruka parses these anchors out of commands/intent.md; a reword must fail here.
  for (const a of ["Rules for the interview:", "If the idea is empty, ask for it first.", "### 3. Read it back and commit"])
    if (!intentC.split("\n").includes(a)) failures.push(`pro-ai-sdlc: commands/intent.md lost the anchor line "${a}"`);
  const ruleBlock = intentC.split("Rules for the interview:")[1]?.split("If the idea is empty")[0] ?? "";
  if (!ruleBlock.includes("Let the person describe the problem in their own words.")) failures.push("pro-ai-sdlc: commands/intent.md interview rules lost their first rule");
  const wantHeadings = ["## Problem", "## Proposed outcome", "## Affected users and systems", "## Constraints", "## Out of scope", "## Success looks like", "## Open questions", "## Evidence"];
  for (const h of wantHeadings) if (!intentT.split("\n").includes(h)) failures.push(`pro-ai-sdlc: templates/intent.md lost the exact heading line "${h}"`);
  for (const [c, t] of [["spec", "spec.md"], ["plan", "plan.md"], ["review", "REVIEW.md"]])
    if (!(read(`commands/${c}.md`) ?? "").includes(`\${CLAUDE_PLUGIN_ROOT}/templates/${t}`)) failures.push(`pro-ai-sdlc: /${c} does not read templates/${t}`);
  // /execute: the gate and the env copy are scripts, Opus builds, and it never merges.
  const execC = read("commands/execute.md");
  if (execC === null) failures.push("pro-ai-sdlc: commands/execute.md missing");
  else {
    for (const s of ["execute-gate.py", "copy-env.py"]) {
      if (!execC.includes(`\${CLAUDE_PLUGIN_ROOT}/scripts/${s}`)) failures.push(`pro-ai-sdlc: /execute does not run scripts/${s}`);
      if (read(`scripts/${s}`) === null) failures.push(`pro-ai-sdlc: scripts/${s} missing`);
    }
    if (!/^model: opus$/m.test(execC.split("---")[1] ?? "")) failures.push("pro-ai-sdlc: /execute frontmatter lacks model: opus");
    for (const h of ["## Done", "## Departures from plan", "## Order of work", "## Proof of done"])
      if (!execC.includes(h)) failures.push(`pro-ai-sdlc: /execute does not name the plan's ${h} section`);
    if (!execC.split("\n").includes("Never merge, never push to the default branch, never force-push and never pass `--no-verify`."))
      failures.push("pro-ai-sdlc: /execute lost its never-merge line");
    // loop guardrails (ADR-0017): the stop list, the scope rules and the definition-of-done pointer.
    for (const a of ["## Stop list", "## Scope discipline", "## Noticed but not touched", "git add -A", "Things I didn't touch", "Potential concerns", "consented in Risks", "Stop-list categories:", "references/definition-of-done.md", "Build it? (yes to continue)", "never opens an env file"])
      if (!execC.includes(a)) failures.push(`pro-ai-sdlc: /execute lacks the anchor "${a}"`);
    // the two section headings must stand alone on a line; other text also names them.
    for (const h of ["## Stop list", "## Scope discipline"])
      if (!execC.split("\n").includes(h)) failures.push(`pro-ai-sdlc: /execute has no heading line "${h}"`);
    const stopBlock = execC.split(/^## Stop list\s*$/m)[1]?.split(/^## /m)[0] ?? "";
    for (const w of ["auth", "migrations", "payments", "deploys", "secrets"])
      if (!stopBlock.includes(w)) failures.push(`pro-ai-sdlc: /execute stop list does not name "${w}"`);
  }
  // loop upgrades (ADR-0017): definition of done, plan and spec shapes, agent lenses and the ADR status.
  const need = (file, anchors, ci = false) => {
    const body = read(file);
    if (body === null) { failures.push(`pro-ai-sdlc: ${file} missing`); return; }
    const hay = ci ? body.toLowerCase() : body;
    for (const a of anchors) if (!hay.includes(ci ? a.toLowerCase() : a)) failures.push(`pro-ai-sdlc: ${file} lacks the anchor "${a}"`);
  };
  need("references/definition-of-done.md", ["Addy Osmani"]);
  need("templates/plan.md", ["## Noticed but not touched", "references/definition-of-done.md", "Checkpoint", "- Build commit:"]);
  need("commands/plan.md", ["references/definition-of-done.md", "XS", "Checkpoint"]);
  need("commands/plan.md", ["never overwrite"], true);
  need("templates/spec.md", ["## Assumptions", "### Boundaries", "Always:", "Ask first:", "Never:"]);
  need("commands/spec.md", ["capability-map.md", "unconfirmed"]);
  for (const f of ["agents/verifier.md", ".codex-plugin/agents/verifier.toml"]) need(f, ["one concept per test", "A test that never fails", "at best `VERDICT: incomplete`"]);
  for (const f of ["agents/simplifier.md", ".codex-plugin/agents/simplifier.toml"]) need(f, ["git blame", "## 2b. Before removing anything"]);
  need("commands/adr.md", ["deprecated", "Never delete"]);
  need("templates/adr.md", ["deprecated"]);
  // review policy (R21): the template, the reviewer and its Codex twin, and /pr-babysit carry the convergence rules.
  const revT = read("templates/REVIEW.md") ?? "";
  for (const h of ["What failure looks like here", "Evidence", "Pre-existing", "Rounds"])
    if (!new RegExp(`^#{1,6} ${h}\\s*$`, "m").test(revT)) failures.push(`pro-ai-sdlc: templates/REVIEW.md lacks the heading "${h}"`);
  for (const f of ["agents/reviewer.md", ".codex-plugin/agents/reviewer.toml"]) {
    const body = read(f) ?? "";
    for (const w of ["Pre-existing", "since"]) if (!body.includes(w)) failures.push(`pro-ai-sdlc: ${f} does not name "${w}"`);
  }
  // review memory and checked findings (intent/2026-11-07-reaching-done, spec-m1 R10 to R20, R25 to R27, ADR-0027).
  const validation = ["find the callers, guards and tests that reach the changed code", "list it under skipped with that `path:line`", "Zero findings is a valid result", "also occurs with the base version of the code"];
  for (const f of ["agents/reviewer.md", ".codex-plugin/agents/reviewer.toml"])
    need(f, ["## Grade mode", "grade <table path>", "A reply, a commit message or a resolved thread is never evidence.", "Grade mode runs no passes and raises no new finding",
      "`important: <n>  nits: <n>  pre-existing: <n>  skipped: 0`", "`graded: fixed <n> not fixed <n> no longer applies <n>`", ...validation]);
  for (const f of ["plugins/pro-quality/agents/code-reviewer.md", "plugins/pro-quality/.codex-plugin/agents/code-reviewer.toml"]) {
    const body = existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), "utf8") : "";
    for (const a of validation) if (!body.includes(a)) failures.push(`pro-quality: ${f} lacks the anchor "${a}"`);
  }
  need("commands/review.md", ["lessons.py\" table --ref", "lessons.py\" grade --ref", "lessons.py\" raise --ref", "lessons.py\" round --ref",
    "fresh pass skipped: <n> not fixed", "never narrows grade mode", "Never pass the table to the fresh pass",
    "never runs the passes itself", "`graded: fixed <n> not fixed <n> no longer applies <n>`"]);
  need("templates/REVIEW.md", ["merge-base..head", "grade"]);
  const shipSkill = join(ROOT, "plugins", "pro-ship", "skills", "ship", "SKILL.md");
  const shipT = existsSync(shipSkill) ? readFileSync(shipSkill, "utf8") : "";
  for (const a of ["grading skipped: pro-ai-sdlc not installed", "ship-<first 12 of the merge base>", "pr-check.py\" find --enabled pro-ai-sdlc lessons.py", "<git merge-base base head>..<head>", "Never pass the table to the fresh pass", "never runs the code review itself"])
    if (!shipT.includes(a)) failures.push(`pro-ship: skills/ship/SKILL.md lacks the anchor "${a}"`);
  // the reviewer's model (intent/2026-11-07-reaching-done, spec-m2 R5, R6, R12, R17).
  const modelLine = "`model: <the model id you run on>  host: <claude or codex>`";
  for (const f of ["agents/reviewer.md", ".codex-plugin/agents/reviewer.toml"]) need(f, [modelLine]);
  for (const f of ["plugins/pro-quality/agents/code-reviewer.md", "plugins/pro-quality/.codex-plugin/agents/code-reviewer.toml"]) {
    const body = existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), "utf8") : "";
    if (!body.includes(modelLine)) failures.push(`pro-quality: ${f} lacks the closing model line ${modelLine}`);
  }
  need("commands/execute.md", ["`python3 \"${CLAUDE_PLUGIN_ROOT}/scripts/reviewmodel.py\" marker`", "append the one line `pr-check.py marker` prints as the last line of the body"]);
  need("commands/review.md", ["scripts/reviewmodel.py\" --host", "--fresh ran|skipped --model <id> --host claude|codex", "Never pass the required model in place of the one that ran"]);
  need("skills/doubt-driven-development/SKILL.md", ["scripts/reviewmodel.py\" --host"]);
  need("templates/REVIEW.md", ["## Review model"]);
  const prcSkill = join(ROOT, "plugins", "pro-ship", "skills", "pr-check", "SKILL.md");
  const prcT = existsSync(prcSkill) ? readFileSync(prcSkill, "utf8") : "";
  for (const a of ["review-model --host", "`range`, `host` and `model`", "Never record the required model in place of the one that ran"])
    if (!prcT.includes(a)) failures.push(`pro-ship: skills/pr-check/SKILL.md lacks the anchor "${a}"`);
  for (const a of ["review-model --host", "`model_mismatch`", "whose `result` is `pass`", "\"reviewers\": [{"])
    if (!shipT.includes(a)) failures.push(`pro-ship: skills/ship/SKILL.md lacks the anchor "${a}"`);
  const babyC = read("commands/pr-babysit.md") ?? "";
  if (!babyC.includes("three rounds")) failures.push('pro-ai-sdlc: commands/pr-babysit.md does not say "three rounds"');
  if (/\bfive\b/i.test(babyC)) failures.push('pro-ai-sdlc: commands/pr-babysit.md still says "five"');
  return { failures, warnings };
};

// Review handoff contract (R21, R22): the one template the reviewer is dispatched with
// carries exactly four fields; no field is a place for an author description,
// a summary or earlier findings. The reviewer agent must name the same four fields.
checks["handoff"] = () => {
  const failures = [], warnings = [];
  const want = ["range", "brief", "policy", "risk"];
  const main = "plugins/pro-quality/skills/requesting-code-review/handoff.md";
  if (!existsSync(join(ROOT, main))) failures.push(`${main} missing`);
  const files = new Set(walkFiles(PLUGINS_DIR, (f) => f.endsWith("/handoff.md")).map((f) => relative(ROOT, f)));
  for (const f of files) {
    const text = readFileSync(join(ROOT, f), "utf8");
    const block = text.split(/^## Fields\s*$/m)[1]?.split(/^## /m)[0];
    if (block === undefined) { failures.push(`${f}: no "## Fields" section`); continue; }
    const names = [...block.matchAll(/^- `([^`]+)`:/gm)].map((m) => m[1]);
    if (names.join(",") !== want.join(","))
      failures.push(`${f}: fields are [${names.join(", ")}], expected exactly [${want.join(", ")}]`);
    for (const m of text.matchAll(/\{\s*([A-Za-z_ -]+?)\s*\}/g))
      if (/^(description|summary|findings|claim|reasoning)$/i.test(m[1])) failures.push(`${f}: placeholder {${m[1]}} is barred`);
  }
  const agent = "plugins/pro-quality/agents/code-reviewer.md";
  if (!existsSync(join(ROOT, agent))) failures.push(`${agent} missing`);
  else {
    const body = readFileSync(join(ROOT, agent), "utf8");
    for (const w of want) if (!body.includes(w)) failures.push(`${agent} does not name the field "${w}"`);
  }
  return { failures, warnings };
};

// Doubt step (R24, R25): the reviewer's instruction text has no slot for the author's claim,
// the skill keeps its own four-field handoff matching pro-quality's, /execute names the skill
// and the two copies of the Codex runner are byte-identical.
checks["doubt"] = () => {
  const failures = [], warnings = [];
  const dir = "plugins/pro-ai-sdlc/skills/doubt-driven-development";
  const rd = (f) => (existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f), "utf8") : null);
  for (const f of ["SKILL.md", "doubt-instructions.md", "handoff.md"])
    if (rd(`${dir}/${f}`) === null) failures.push(`${dir}/${f} missing`);
  const instr = rd(`${dir}/doubt-instructions.md`);
  if (instr !== null) {
    if (/\{[^}\n]*\}/.test(instr) || /<[A-Za-z][^>\n]*>/.test(instr)) failures.push("doubt-instructions.md has a placeholder in braces or angle brackets");
    if (!instr.includes("Do not validate")) failures.push('doubt-instructions.md lacks "Do not validate"');
    if (!instr.includes("read the callers, guards and tests that reach the range")) failures.push('doubt-instructions.md does not tell the reviewer to "read the callers, guards and tests that reach the range"');
  }
  const skill = rd(`${dir}/SKILL.md`);
  if (skill !== null) {
    if (!skill.includes("three rounds")) failures.push('SKILL.md does not say "three rounds"');
    if (!skill.includes("never sent to the reviewer")) failures.push('SKILL.md does not say the claim is "never sent to the reviewer"');
    if (!skill.includes("Strip reasoning, not evidence")) failures.push('SKILL.md lacks "Strip reasoning, not evidence"');
  }
  const mine = rd(`${dir}/handoff.md`), theirs = rd("plugins/pro-quality/skills/requesting-code-review/handoff.md");
  if (mine !== null && theirs !== null) {
    const names = (t) => [...(t.split(/^## Fields\s*$/m)[1]?.split(/^## /m)[0] ?? "").matchAll(/^- `([^`]+)`:/gm)].map((m) => m[1]).join(",");
    if (names(mine) !== names(theirs)) failures.push(`${dir}/handoff.md names fields [${names(mine)}] but pro-quality's names [${names(theirs)}]`);
    if (!mine.includes("Nothing else goes in any field")) failures.push(`${dir}/handoff.md lacks the closing "Nothing else goes in any field" line`);
  }
  const exec = rd("plugins/pro-ai-sdlc/commands/execute.md");
  if (exec === null) failures.push("plugins/pro-ai-sdlc/commands/execute.md missing");
  else {
    if (!/^## Doubt\s*$/m.test(exec)) failures.push("commands/execute.md has no `## Doubt` heading");
    if (!exec.includes("doubt-driven-development")) failures.push("commands/execute.md does not name doubt-driven-development");
    if (exec.split("adding `--draft` when any doubted step ends with open findings (three rounds, or two rounds with none actionable)").length < 3) failures.push("commands/execute.md lacks the shared --draft phrase");
    if (!exec.includes("classifier could not run")) failures.push('commands/execute.md lacks the loud "classifier could not run" line');
  }
  const ship = "plugins/pro-ship/scripts/codex-run.py", copy = "plugins/pro-ai-sdlc/scripts/codex-run.py";
  const a = existsSync(join(ROOT, ship)) ? readFileSync(join(ROOT, ship)) : null;
  const b = existsSync(join(ROOT, copy)) ? readFileSync(join(ROOT, copy)) : null;
  if (!a && !b) failures.push(`${ship} missing`);
  else if (!a || !b) failures.push(`${!a ? ship : copy} missing while the other copy exists`);
  else if (!a.equals(b)) failures.push(`${copy} differs from ${ship}; change both in one commit`);
  return { failures, warnings };
};

// ── runner ──────────────────────────────────────────────────────────────────
// Every slash command written anywhere in this repo carries its plugin namespace.
//
// Claude Code registers a plugin's commands under the plugin's name, so a bare `/pro-dev`
// is not a shorter spelling of `/pro-core:pro-dev`; it is a command that does not exist and
// typing it does nothing. Someone setting the marketplace up on a fresh machine was told to
// run `/pro-dev install` and nothing happened. Nine command names here are owned by more than
// one plugin, so the short form is not even unambiguous - `/review` could mean five commands.
//
// The name set is built from the command files themselves, so a new command is covered the
// moment it lands. A block that names another project's commands, or that shows the broken
// form on purpose, opts out between `<!-- command-namespace: off -->` and
// `<!-- command-namespace: on -->` markers (see docs/command-naming.md).
checks.commandNamespace = (m) => {
  const failures = [], warnings = [];
  const names = new Set();
  for (const p of m.plugins) {
    const dir = join(p.dir, "commands");
    if (!isDir(dir)) continue;
    for (const f of readdirSync(dir)) if (f.endsWith(".md")) names.add(f.replace(/\.md$/, ""));
  }
  if (!names.size) { failures.push("no command files found under plugins/*/commands - the namespace check has nothing to enforce"); return { failures, warnings }; }
  // Longest first so /pr-babysit is not matched as /pr.
  const alt = [...names].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  // A command reference is a / that no path, namespace, word, substitution or placeholder runs
  // into, a known command name, then no character that would make it a path, a longer word or a
  // longer word. The ) and > on the left keep `$(git rev-parse --show-toplevel)/intent` and the
  // `<id>/plan` branch name out, and the guard in the loop below keeps a regex literal out. Those
  // are path segments that happen to be spelled like a command and they must stay bare.
  // A leading < is an XML or HTML closing tag such as </frame>, not a command.
  const pat = new RegExp(`(?<![a-zA-Z0-9_./:)><-])/(${alt})(?![a-zA-Z0-9_/.-])`, "g");

  const res = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", timeout: 10_000, maxBuffer: 32 << 20 });
  if (res.error || res.signal || res.status !== 0) {
    warnings.push(`command-namespace scan skipped - git ls-files could not answer (${res.error?.code ?? res.signal ?? res.status})`);
    return { failures, warnings };
  }
  const exts = [".md", ".json", ".mjs", ".py", ".toml", ".sh", ".yaml", ".yml"];
  for (const relPath of res.stdout.split("\0").filter(Boolean)) {
    if (!exts.some((e) => relPath.endsWith(e))) continue;
    if (NAMESPACE_EXEMPT_PREFIXES.some((pre) => relPath.startsWith(pre))) continue;
    if (relPath.includes("/evals/")) continue;
    const full = join(ROOT, relPath);
    let text;
    try {
      if (lstatSync(full).isSymbolicLink()) continue; // it points at a file this scan already read
      text = readFileSync(full, "utf8");
    } catch { continue; }
    let live = true;
    let lineNo = 0;
    for (const line of text.split("\n")) {
      lineNo += 1;
      if (line.includes("command-namespace: off")) { live = false; continue; }
      if (line.includes("command-namespace: on")) { live = true; continue; }
      if (!live) continue;
      for (const hit of line.matchAll(pat)) {
        // `r"/intent\.md"` is a regex over a repo path, not a command reference.
        if (line[hit.index + hit[0].length] === "\\") continue;
        const name = hit[1];
        const owners = m.plugins.filter((p) => existsSync(join(p.dir, "commands", `${name}.md`))).map((p) => p.name);
        const full_ = owners.length === 1 ? `/${owners[0]}:${name}` : owners.map((o) => `/${o}:${name}`).join(" or ");
        failures.push(`${relPath}:${lineNo}: "/${name}" has no plugin namespace - write ${full_}, because Claude Code resolves nothing shorter (docs/command-naming.md)`);
      }
    }
  }
  return { failures, warnings };
};

// Capability discovery (ADR-0034): pro-core and pro-ai-sdlc-egm each ship capability_match.py because
// plugins do not import each other; the copies must be byte for byte the same. Every discovery block
// (inside specialist.json, or discovery.json at a plugin root) has 8 to 15 intents and 5 to 10 negatives
// and the hook is the one pro-core registers. A specialist without a block only warns.
checks["discovery"] = () => {
  const failures = [], warnings = [];
  const copies = ["plugins/pro-core/scripts/capability_match.py", "plugins/pro-ai-sdlc-egm/scripts/capability_match.py"];
  const bodies = copies.map((f) => (existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f)) : null));
  copies.forEach((f, i) => { if (bodies[i] === null) failures.push(`${f} missing`); });
  if (bodies[0] && bodies[1] && !bodies[0].equals(bodies[1])) failures.push(`${copies[1]} differs from ${copies[0]}; change both copies in one commit`);
  if (!existsSync(join(ROOT, "plugins/pro-core/scripts/capability-nudge.py"))) failures.push("plugins/pro-core/scripts/capability-nudge.py missing");
  if (!existsSync(join(ROOT, "plugins/pro-core/skills/capability-discovery/SKILL.md"))) failures.push("plugins/pro-core/skills/capability-discovery/SKILL.md missing");
  const strs = (v) => Array.isArray(v) && v.every((x) => typeof x === "string" && x.trim() !== "");
  const withBlock = new Set();
  for (const p of model.plugins) {
    const sj = join(p.dir, "specialist.json"), dj = join(p.dir, "discovery.json");
    const fromSpec = existsSync(sj) ? readJSON(sj) : null;
    const fromFile = existsSync(dj) ? readJSON(dj) : null;
    if (fromSpec?.discovery && fromFile) warnings.push(`${p.name}: has a discovery block in specialist.json and a discovery.json; the specialist.json block wins`);
    const where = fromSpec?.discovery ? "specialist.json" : fromFile ? "discovery.json" : null;
    const block = fromSpec?.discovery ?? fromFile?.discovery;
    if (!where) {
      if (isSpecialist(p)) warnings.push(`${p.name}: a specialist with no discovery block is never suggested`);
      continue;
    }
    withBlock.add(p.name);
    const at = `${p.name}/${where}`;
    if (typeof block !== "object" || block === null) { failures.push(`${at}: discovery must be an object`); continue; }
    for (const k of ["intents", "negatives", "strong", "weak", "stack"]) if (!strs(block[k])) failures.push(`${at}: discovery.${k} must be a list of non-empty strings`);
    if (strs(block.intents) && (block.intents.length < 8 || block.intents.length > 15)) failures.push(`${at}: discovery.intents has ${block.intents.length}; it needs 8 to 15`);
    if (strs(block.negatives) && (block.negatives.length < 5 || block.negatives.length > 10)) failures.push(`${at}: discovery.negatives has ${block.negatives.length}; it needs 5 to 10`);
    if (strs(block.strong) && block.strong.length === 0) failures.push(`${at}: discovery.strong is empty`);
    if (where === "discovery.json") for (const k of ["schemaVersion", "domain", "label", "covers"]) if (fromFile[k] === undefined) failures.push(`${at}: ${k} is missing`);
    if (where === "discovery.json" && fromFile.schemaVersion !== 1) failures.push(`${at}: schemaVersion must be 1`);
  }
  const hooks = existsSync(join(ROOT, "plugins/pro-core/hooks/hooks.json")) ? readJSON(join(ROOT, "plugins/pro-core/hooks/hooks.json")) : {};
  const ups = (hooks.hooks?.UserPromptSubmit ?? []).flatMap((g) => g.hooks ?? []).map((h) => h.command ?? "");
  if (!ups.some((c) => c.includes("scripts/capability-nudge.py"))) failures.push("plugins/pro-core/hooks/hooks.json does not register capability-nudge.py under UserPromptSubmit");
  for (const f of ["tests/cases/discovery.jsonl", "tests/cases/discovery-conversations.jsonl"]) {
    const path = join(ROOT, f);
    if (!existsSync(path)) { failures.push(`${f} missing`); continue; }
    const rows = [];
    readFileSync(path, "utf8").split("\n").forEach((line, i) => {
      if (!line.trim()) return;
      try { rows.push(JSON.parse(line)); } catch { failures.push(`${f}:${i + 1}: not valid JSON`); }
    });
    const names = [];
    for (const r of rows) {
      if (f.endsWith("discovery.jsonl")) names.push(r.expect);
      else for (const t of r.turns ?? []) { names.push(t.expect, t.resume); }
    }
    for (const n of names) {
      const plugin = typeof n === "string" ? n.replace(/^installed:/, "") : null;
      if (plugin && !withBlock.has(plugin)) failures.push(`${f}: expects ${plugin}, which has no discovery block`);
    }
    if (f.endsWith("discovery.jsonl") && rows.length < 80) failures.push(`${f}: ${rows.length} cases; it needs at least 80`);
    if (f.endsWith("conversations.jsonl") && rows.length < 15) failures.push(`${f}: ${rows.length} conversations; it needs at least 15`);
  }
  return { failures, warnings };
};

const only = process.argv[2];
const model = loadModel();
const names = only ? [only] : Object.keys(checks);
let failed = 0, warned = 0;

for (const name of names) {
  const check = checks[name];
  if (!check) { console.error(`unknown check '${name}'. available: ${Object.keys(checks).join(", ")}`); process.exit(2); }
  const { failures, warnings } = check(model);
  failed += failures.length; warned += warnings.length;
  const status = failures.length ? "FAIL" : "pass";
  const icon = failures.length ? "✗" : "✓";
  console.log(`${icon} ${name.padEnd(14)} ${status}${warnings.length ? `  (${warnings.length} warn)` : ""}`);
  for (const f of failures) console.log(`    ✗ ${f}`);
  for (const w of warnings) console.log(`    ! ${w}`);
}

console.log(`\n${failed ? "✗" : "✓"} ${names.length} checks · ${failed} failures · ${warned} warnings`);
process.exit(failed ? 1 : 0);
