#!/usr/bin/env node
// Behaviour test for the SDLC methodology contract (docs/methodology-manifest.md): each SDLC plugin's
// sdlc-methodology.json fits docs/schemas/sdlc-methodology.schema.json and names commands and a script that
// exist, and its sdlc-status.py prints JSON that fits docs/schemas/sdlc-status.schema.json at every stage of a
// change. Every case runs in a throwaway git repo under the OS temp dir with GIT_CONFIG_GLOBAL=/dev/null.
//
//   node tests/methodology.mjs
//
// Exports runMethodologyCases() for tests/check.mjs.

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, realpathSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { validate } from "./lib/jsonschema.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENV = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_TERMINAL_PROMPT: "0" };
const json = (p) => JSON.parse(readFileSync(p, "utf8"));
const METHOD_SCHEMA = json(join(ROOT, "docs", "schemas", "sdlc-methodology.schema.json"));
const STATUS_SCHEMA = json(join(ROOT, "docs", "schemas", "sdlc-status.schema.json"));
export const METHODOLOGY_PLUGINS = ["pro-ai-sdlc", "pro-ai-sdlc-egm"];

const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, env: ENV, encoding: "utf8", timeout: 120000 });
const git = (cwd, ...args) => run("git", args, cwd);

const REVIEW = "# Review\n\n## Roles\n\n```yaml\nroles:\n  product_owner: [Pat Product]\n  engineer: [Eve Engineer]\n  lead: [Lee Lead]\n  policy_owner: [Pol Policy]\n  platform_owner: [Eve Engineer]\n```\n";

const intent = ({ id, title, risk, extra = "" }) => `---
id: ${id}
source: idea
kind: change
breaking: false
status: accepted
risk: ${risk}
level: 1
created: 2026-11-18T10:00:00+00:00
author: Eve Engineer
${extra}---

# Intent: ${title}

## Problem

Tasks in the todo list are hard to manage.

## Proposed outcome

The list shows it.

## Affected users and systems

People who keep a todo list in the browser.

## Constraints

None.

## Out of scope

Everything else.

## Success looks like

The list shows it.

## Open questions

None.

## Evidence

None.
`;

const plan = (status, built = false) => `# Plan: a change

Status: ${status}.

## Order of work

1. Do it (size XS)

## Done

- Build commit: ${built ? "abc1234" : "<sha>"}
`;

const design = "# Tasks\n\n## Overview\n\nA todo list.\n\n## Flagged concerns\n\nNone found. Checked REVIEW.md.\n";

function makeRepo(base) {
  const repo = join(base, "repo");
  mkdirSync(repo, { recursive: true });
  git(repo, "init", "-q", "-b", "main");
  git(repo, "config", "user.name", "Eve Engineer");
  git(repo, "config", "user.email", "eve@example.com");
  git(repo, "config", "commit.gpgsign", "false");
  const write = (rel, text) => { mkdirSync(dirname(join(repo, rel)), { recursive: true }); writeFileSync(join(repo, rel), text); };
  const commit = (msg) => { git(repo, "add", "-A"); return git(repo, "commit", "-q", "-m", msg); };
  write("REVIEW.md", REVIEW);
  write("PRODUCT.md", "# Product\n");
  write("SECURITY.md", "# Security\n");
  write("intent/project.json", JSON.stringify({ shortcode: "TDO" }) + "\n");
  write("intent/TDO-1-low/intent.md", intent({ id: "TDO-1", title: "Low", risk: "low" }));
  write("intent/TDO-2-medium/intent.md", intent({ id: "TDO-2", title: "Medium", risk: "medium" }));
  commit("start");
  return { repo, write, commit };
}

export function runMethodologyCases() {
  for (const tool of ["git", "python3"]) {
    if (run(tool, ["--version"], ROOT).status !== 0) return { skipped: `${tool} not found`, results: [] };
  }
  const results = [];
  const add = (id, expect, ok, reason = "") => results.push({ id, expect, ok: !!ok, reason: ok ? "" : String(reason).trim().slice(0, 600) });
  const base = realpathSync(mkdtempSync(join(tmpdir(), "methodology-")));

  try {
    // --- the manifests ---------------------------------------------------------------------------
    for (const name of METHODOLOGY_PLUGINS) {
      const dir = join(ROOT, "plugins", name);
      const file = join(dir, "sdlc-methodology.json");
      if (!existsSync(file)) { add(`${name}-manifest-present`, "sdlc-methodology.json at the plugin root", false, file); continue; }
      const m = json(file);
      const problems = validate(m, METHOD_SCHEMA);
      add(`${name}-manifest-fits-schema`, "no schema problems", problems.length === 0, problems.join("; "));
      add(`${name}-id-is-plugin-name`, "id and prefix follow the plugin name", m.id === name && m.prefix === `${name}:`, `${m.id} ${m.prefix}`);
      const missing = [];
      for (const s of m.steps) {
        const cmd = /^\/([a-z0-9-]+):([a-z0-9-]+)/.exec(s.command);
        if (!cmd || cmd[1] !== name) missing.push(`${s.key}: command ${s.command} is not a ${name} command`);
        else if (!existsSync(join(dir, "commands", `${cmd[2]}.md`))) missing.push(`${s.key}: commands/${cmd[2]}.md`);
      }
      for (const b of m.bare) if (!existsSync(join(dir, "commands", `${b}.md`))) missing.push(`bare ${b}: commands/${b}.md`);
      if (!existsSync(join(dir, m.status.script))) missing.push(`status script ${m.status.script}`);
      add(`${name}-manifest-references-exist`, "every command and the status script exist", missing.length === 0, missing.join("; "));
      add(`${name}-step-keys-unique`, "unique step keys", new Set(m.steps.map((s) => s.key)).size === m.steps.length);
    }

    // --- the status script at every stage -------------------------------------------------------
    for (const name of METHODOLOGY_PLUGINS) {
      const m = json(join(ROOT, "plugins", name, "sdlc-methodology.json"));
      const script = join(ROOT, "plugins", name, m.status.script);
      if (!existsSync(script)) continue;
      const { repo, write, commit } = makeRepo(join(base, name));
      const status = (dir) => {
        const r = run("python3", ["-I", script, ...m.status.args, "--repo", repo, "--json", ...(dir ? [dir] : [])], repo);
        let out = null;
        try { out = JSON.parse(r.stdout); } catch { /* reported by the case */ }
        return { r, out };
      };
      const at = (id, dir, expect, check) => {
        const { r, out } = status(dir);
        if (!out) return add(`${name}-${id}`, expect, false, `exit ${r.status}: ${r.stdout}${r.stderr}`);
        const problems = validate(out, STATUS_SCHEMA);
        if (problems.length) return add(`${name}-${id}`, `${expect} (fits the schema)`, false, problems.join("; "));
        add(`${name}-${id}`, expect, check(out), JSON.stringify(out));
      };
      const keys = (o) => o.steps.map((s) => s.key);
      const state = (o, k) => o.steps.find((s) => s.key === k)?.state;
      const low = "intent/TDO-1-low";
      const med = "intent/TDO-2-medium";

      at("describe-mode", null, "the manifest's step keys and no change", (o) => o.dir === null && JSON.stringify(keys(o)) === JSON.stringify(m.steps.map((s) => s.key)));
      const dm = status(null).out;
      add(`${name}-describe-facts`, "criteria file, writable folders, tracked files and a readonly agent",
        dm && dm.criteriaFile && dm.writable.includes("intent/<slug>") && dm.tracked.includes("intent.md") && dm.readonlyAgents.every((a) => a.startsWith(m.prefix)), JSON.stringify(dm));
      const r0 = run("python3", ["-I", script, "--repo", repo, "--json", "intent/nope"], repo);
      add(`${name}-bad-folder-exits-2`, "exit 2 with a reason on stderr", r0.status === 2 && r0.stderr.trim().length > 0, `${r0.status} ${r0.stderr}`);

      const wantFirst = m.steps[0].key;
      if (name === "pro-ai-sdlc") {
        at("level1-intent-only", low, `spec is next and a machine can run it`, (o) => o.level === 1 && o.next?.key === "spec" && o.next.needsPerson === false && o.next.command === "/pro-ai-sdlc:spec intent/TDO-1-low/intent.md" && !o.approve);
        at("branches-with-id", low, "id/build, folder and slug", (o) => JSON.stringify(o.branches) === JSON.stringify(["TDO-1/build", "TDO-1-low", "low"]));
        write(`${low}/spec.md`, "# Spec\n"); commit("spec");
        at("spec-written", low, "spec done and plan next", (o) => state(o, "spec") === "done" && o.next?.key === "plan" && o.next.command === "/pro-ai-sdlc:plan intent/TDO-1-low/spec.md");
        write(`${low}/plan.md`, plan("draft")); commit("plan");
        at("plan-draft-level1", low, "plan done, approvable, build blocked, no person needed at level 1", (o) => state(o, "plan") === "done" && o.approve?.commitFile === `${low}/plan.md` && o.next?.key === "build" && !!o.next.blocked && o.next.needsPerson === false && state(o, "build") === "blocked");
        const ap = run("python3", ["-I", script, "approve-plan", "--repo", repo, "--approver", "the owner", low], repo);
        add(`${name}-approve-plan-writes`, "exit 0 and Status: approved.", ap.status === 0 && /^Status: approved\.$/m.test(readFileSync(join(repo, low, "plan.md"), "utf8")), ap.stdout + ap.stderr);
        commit("approve");
        at("plan-approved", low, "plan approved and build is next with nothing blocking", (o) => state(o, "plan") === "approved" && o.next?.key === "build" && o.next.blocked === null && o.approve === null);
        write(`${low}/plan.md`, plan("implemented", true)); commit("built");
        at("built", low, "build done and nothing next", (o) => state(o, "build") === "done" && o.next === null);
        write(`${med}/spec.md`, "# Spec\n"); commit("spec med");
        at("level2-needs-person", med, "level 2 and the plan step needs a person", (o) => o.level === 2 && o.next?.key === "plan" && o.next.needsPerson === true);
        write(`${med}/plan.md`, plan("draft")); commit("plan med");
        at("plan-draft-level2", med, "approving the plan needs a person", (o) => o.next?.key === "build" && o.next.needsPerson === true && !!o.approve);
      } else {
        at("level1-no-design", low, "design skipped and plan next", (o) => o.level === 1 && state(o, "design") === "skipped" && o.next?.key === "plan" && o.next.needsPerson === false && o.next.command === "/pro-ai-sdlc-egm:plan intent/TDO-1-low");
        at("branches-with-id", low, "build, plan, design, folder, slug and brief names", (o) => JSON.stringify(o.branches) === JSON.stringify(["TDO-1/build", "TDO-1/plan", "TDO-1/design", "TDO-1-low", "low", "low-brief"]));
        write(`${low}/plan.md`, plan("draft")); commit("plan");
        at("plan-draft-level1", low, "plan approvable by the plan script and build blocked", (o) => o.approve?.script.endsWith("sdlc-status.py") && state(o, "build") === "blocked" && o.next?.key === "build" && o.next.needsPerson === false);
        const ap = run("python3", ["-I", script, "approve-plan", "--repo", repo, low], repo);
        add(`${name}-approve-plan-writes`, "exit 0 and Status: approved.", ap.status === 0 && /^Status: approved\.$/m.test(readFileSync(join(repo, low, "plan.md"), "utf8")), ap.stdout + ap.stderr);
        commit("approve");
        at("plan-approved", low, "build is next", (o) => o.next?.key === "build" && o.next.blocked === null && state(o, "build") === "todo");

        at("level2-needs-design", med, "design todo, interactive, needs a person", (o) => o.level === 2 && state(o, "design") === "todo" && o.next?.key === wantFirst && o.next.needsPerson === true);
        write("docs/designs/tasks.md", design);
        const d = (...a) => run("python3", ["-I", join(ROOT, "plugins", name, "scripts", "design.py"), "--repo", repo, ...a], repo);
        let r = d("link", "TDO-2", "docs/designs/tasks.md");
        add(`${name}-link-design`, "exit 0", r.status === 0, r.stdout + r.stderr);
        run("python3", ["-I", join(ROOT, "plugins", name, "scripts", "factory.py"), "level", med, "--repo", repo, "--write"], repo);
        commit("design written");
        at("design-written", med, "design done, not approved, plan is next but blocked, approve offered", (o) => state(o, "design") === "done" && o.next?.key === "plan" && !!o.next.blocked && o.next.needsPerson === true && o.approve?.label === "Approve design" && o.approve.commitFile === `${med}/design-record.json`);
        r = d("reviewed", "TDO-2", "--open", "0", "--reviewers", "a,b");
        add(`${name}-review-design`, "exit 0", r.status === 0, r.stdout + r.stderr);
        // The approve call the status names, run as it says: python3 <script> <args> from the repo root.
        const st = status(med).out;
        r = run("python3", ["-I", join(ROOT, "plugins", name, st.approve.script), ...st.approve.args, "--name", "Eve Engineer"], repo);
        add(`${name}-approve-call-runs`, "exit 0 from the status's own approve call", r.status === 0, r.stdout + r.stderr);
        r = d("approve", "TDO-2", "--role", "product_owner", "--name", "Pat Product");
        commit("design approved");
        at("design-approved", med, "design approved and plan next with a machine able to run it", (o) => state(o, "design") === "approved" && o.next?.key === "plan" && o.next.blocked === null && o.approve === null);
        write(`${med}/plan.md`, plan("approved")); commit("plan approved");
        at("plan-approved-level2", med, "build is next and unblocked", (o) => o.next?.key === "build" && o.next.blocked === null && state(o, "build") === "todo");
        write(`${med}/plan.md`, plan("implemented", true)); commit("built");
        at("built", med, "build done and nothing next", (o) => state(o, "build") === "done" && o.next === null);
      }
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
  return { skipped: null, results };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { skipped, results } = runMethodologyCases();
  if (skipped) console.log(`skipped - ${skipped}`);
  for (const r of results) console.log(`${r.ok ? "ok  " : "FAIL"} ${r.id}${r.ok ? "" : ` - expected ${r.expect}: ${r.reason}`}`);
  process.exit(results.some((r) => !r.ok) ? 1 : 0);
}
