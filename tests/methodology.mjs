#!/usr/bin/env node
// Behaviour test for the SDLC methodology contract (docs/methodology-manifest.md): each SDLC plugin's
// sdlc-methodology.json fits docs/schemas/sdlc-methodology.schema.json and names commands and a script that
// exist, and its sdlc-status.py prints JSON that fits docs/schemas/sdlc-status.schema.json at every stage of a
// change. Every case runs in a throwaway git repo under the OS temp dir with GIT_CONFIG_GLOBAL=/dev/null.
//
//   node tests/methodology.mjs
//
// Exports runMethodologyCases() for tests/check.mjs.

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, realpathSync, symlinkSync } from "node:fs";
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
  const origin = join(base, "origin.git");
  git(base, "init", "-q", "--bare", "-b", "main", origin);
  const commit = (msg) => { git(repo, "add", "-A"); const r = git(repo, "commit", "-q", "-m", msg); git(repo, "push", "-q", "origin", "main"); return r; };
  write("REVIEW.md", REVIEW);
  write("PRODUCT.md", "# Product\n");
  write("SECURITY.md", "# Security\n");
  write("intent/project.json", JSON.stringify({ shortcode: "TDO" }) + "\n");
  write("intent/TDO-1-low/intent.md", intent({ id: "TDO-1", title: "Low", risk: "low" }));
  write("intent/TDO-2-medium/intent.md", intent({ id: "TDO-2", title: "Medium", risk: "medium" }));
  git(repo, "remote", "add", "origin", origin);
  commit("start");
  git(repo, "remote", "set-head", "origin", "main");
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
      if (m.afterMerge && !existsSync(join(dir, m.afterMerge.script))) missing.push(`afterMerge script ${m.afterMerge.script}`);
      add(`${name}-manifest-references-exist`, "every command and the status script exist", missing.length === 0, missing.join("; "));
      add(`${name}-step-keys-unique`, "unique step keys", new Set(m.steps.map((s) => s.key)).size === m.steps.length);
      // The build command makes its own worktree, so the manifest says a host starts it in the main checkout.
      add(`${name}-build-step-makes-its-own-worktree`, "the last step declares worktree own and no other step does", m.steps.every((s, i) => (s.worktree === "own") === (i === m.steps.length - 1)), JSON.stringify(m.steps.map((s) => [s.key, s.worktree])));
      const odd = validate({ ...m, steps: m.steps.map((s, i) => (i === 0 ? { ...s, worktree: "elsewhere" } : s)) }, METHOD_SCHEMA);
      add(`${name}-worktree-value-is-checked`, "a worktree value other than host or own fails the schema", odd.length > 0, "the schema accepted worktree: elsewhere");
      const host = validate({ ...m, steps: m.steps.map((s, i) => (i === 0 ? { ...s, worktree: "host" } : s)) }, METHOD_SCHEMA);
      add(`${name}-worktree-host-is-allowed`, "worktree host fits the schema", host.length === 0, host.join("; "));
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
      const statusAs = (dir, approver) => {
        const r = run("python3", ["-I", script, ...m.status.args, "--repo", repo, "--json", "--approver", approver, dir], repo);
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
        // The property: wherever status says the build is unblocked, the gate itself accepts the plan.
        if (dir && out.steps.find((x) => x.key === "build")?.state === "todo") {
          const g = run("python3", ["-I", join(ROOT, "plugins", name, "scripts", "execute-gate.py"), `${dir}/plan.md`], repo);
          add(`${name}-${id}-gate-agrees`, "execute-gate.py accepts a plan status calls buildable", g.status === 0, g.stdout + g.stderr);
        }
      };
      const keys = (o) => o.steps.map((s) => s.key);
      const state = (o, k) => o.steps.find((s) => s.key === k)?.state;
      const low = "intent/TDO-1-low";
      const med = "intent/TDO-2-medium";

      at("branch-roles", low, "branchRoles names every branch and only the build's are build", (o) => JSON.stringify(Object.keys(o.branchRoles)) === JSON.stringify(o.branches)
        && (name === "pro-ai-sdlc" ? Object.values(o.branchRoles).every((v) => v === "build")
          : o.branchRoles["TDO-1/build"] === "build" && o.branchRoles["TDO-1/plan"] === "plan" && o.branchRoles["TDO-1/design"] === "design" && o.branchRoles["low-brief"] === "intent"
            && Object.entries(o.branchRoles).filter(([, v]) => v === "build").map(([k]) => k).join() === "TDO-1/build,TDO-1-low,low"));
      at("describe-mode", null, "the manifest's step keys and no change", (o) => o.dir === null && JSON.stringify(keys(o)) === JSON.stringify(m.steps.map((s) => s.key)));
      const dm = status(null).out;
      add(`${name}-describe-facts`, "criteria file, writable folders, tracked files and a readonly agent",
        dm && dm.criteriaFile && dm.writable.includes("intent/<slug>") && dm.tracked.includes("intent.md") && dm.readonlyAgents.every((a) => a.startsWith(m.prefix)), JSON.stringify(dm));
      const r0 = run("python3", ["-I", script, "--repo", repo, "--json", "intent/nope"], repo);
      add(`${name}-bad-folder-exits-2`, "exit 2 with a reason on stderr", r0.status === 2 && r0.stderr.trim().length > 0, `${r0.status} ${r0.stderr}`);

      {
        // --approver is one clean line; anything else is exit 2 and no JSON.
        const long = "x".repeat(121);
        for (const [label, bad] of [["newline", "a\nb"], ["control", "a\u0007b"], ["blank", "   "], ["too-long", long]]) {
          const r = run("python3", ["-I", script, "--repo", repo, "--json", "--approver", bad, low], repo);
          add(`${name}-bad-approver-${label}`, "exit 2 with a one-line reason and no JSON", r.status === 2 && r.stdout === "" && /approver/.test(r.stderr) && r.stderr.trim().split("\n").length === 1, `${r.status} ${r.stdout}${r.stderr}`);
        }
        const d0 = run("python3", ["-I", script, "--repo", repo, "--json", "--approver", "the owner"], repo);
        let o0 = {}; try { o0 = JSON.parse(d0.stdout); } catch { /* reported */ }
        add(`${name}-describe-names-approver`, "describe mode reports the approver", d0.status === 0 && o0.approver === "the owner" && validate(o0, STATUS_SCHEMA).length === 0, d0.stdout + d0.stderr);
        add(`${name}-manifest-declares-approver-arg`, "status.approverArg is --approver", m.status.approverArg === "--approver", JSON.stringify(m.status));
      }
      const wantFirst = m.steps[0].key;
      // --- the refusal paths, the same for every methodology -------------------------------------
      let nextNo = 20;
      const mk = (slug, files = {}, { extra = "", id, noIntent = false, risk = "low" } = {}) => {
        const n = nextNo++;
        const dir = `intent/TDO-${n}-${slug}`;
        if (!noIntent) write(`${dir}/intent.md`, intent({ id: id ?? `TDO-${n}`, title: slug, risk, extra }));
        for (const [f, t] of Object.entries(files)) write(`${dir}/${f}`, t);
        commit(slug);
        return dir;
      };
      const planStage = (id, expect, plantext, check) => {
        const dir = mk(id, { "plan.md": plantext, ...(name === "pro-ai-sdlc" ? { "spec.md": "# Spec\n" } : {}) });
        at(id, dir, expect, (o) => check(o, dir));
      };
      const unapproved = (o) => state(o, "plan") === "done" && state(o, "build") === "blocked" && /not approved/.test(o.steps.find((x) => x.key === "build").reason) && o.approve === null && /not approved/.test(o.next?.blocked ?? "");
      planStage("capital-approved", "a committed Status: Approved. is not approved", plan("Approved"), unapproved);
      planStage("approved-with-changes", "Status: approved with changes is not approved", plan("approved with changes"), unapproved);
      {
        const dir = mk("uncommitted", { "spec.md": "# Spec\n" });
        write(`${dir}/plan.md`, plan("approved"));
        at("uncommitted-approved-plan", dir, "plan not approved and build blocked while the plan is uncommitted", (o) => state(o, "plan") === "done" && /not tracked|uncommitted/.test(o.steps[1].reason) && state(o, "build") === "blocked" && /commit the plan/.test(o.next?.blocked ?? "") && o.approve === null);
        commit("commit the plan");
        at("committed-approved-plan", dir, "plan approved once committed", (o) => state(o, "plan") === "approved" && state(o, "build") === "todo" && o.next?.blocked === null);
      }
      {
        const dir = mk("approve-then-commit", { "spec.md": "# Spec\n", "plan.md": plan("draft") });
        const r1 = run("python3", ["-I", script, "approve-plan", "--repo", repo, dir], repo);
        add(`${name}-approve-window`, "right after approve-plan the build is still blocked until the commit", r1.status === 0 && status(dir).out?.next?.blocked !== null && state(status(dir).out, "build") === "blocked", r1.stdout + r1.stderr);
        commit("approved");
      }
      {
        const dir = mk("rejected", { "spec.md": "# Spec\n", "plan.md": plan("rejected") });
        at("rejected-plan", dir, "plan blocked, build blocked, nothing to approve", (o) => state(o, "plan") === "blocked" && state(o, "build") === "blocked" && o.approve === null);
        const r = run("python3", ["-I", script, "approve-plan", "--repo", repo, dir], repo);
        add(`${name}-approve-plan-refuses-rejected`, "exit 2 and the file unchanged", r.status === 2 && /^Status: rejected\.$/m.test(readFileSync(join(repo, dir, "plan.md"), "utf8")), r.stdout + r.stderr);
      }
      {
        const dir = mk("implemented", { "spec.md": "# Spec\n", "plan.md": plan("implemented") });
        const r = run("python3", ["-I", script, "approve-plan", "--repo", repo, dir], repo);
        add(`${name}-approve-plan-refuses-implemented`, "exit 2", r.status === 2 && /only a draft/.test(r.stderr), r.stdout + r.stderr);
        at("implemented-plan", dir, "build done and no approve", (o) => state(o, "build") === "done" && o.approve === null && o.next === null);
      }
      {
        const a = mk("dup-a", { "plan.md": plan("approved"), ...(name === "pro-ai-sdlc" ? { "spec.md": "# Spec\n" } : {}) }, { id: "TDO-90" });
        mk("dup-b", {}, { id: "TDO-90" });
        at("duplicate-id-blocks-build", a, "build blocked by the shared id", (o) => state(o, "build") === "blocked" && /TDO-90/.test(o.steps.find((x) => x.key === "build").reason));
      }
      {
        const dir = mk("no-intent", { "spec.md": "# Spec\n" }, { noIntent: true });
        at("missing-intent", dir, "every row blocked and no level", (o) => o.level === null && o.id === null && o.steps.every((x) => x.state === "blocked" && /intent\.md/.test(x.reason)));
        const r = run("python3", ["-I", script, "approve-plan", "--repo", repo, dir], repo);
        add(`${name}-approve-plan-refuses-no-intent`, "exit 2 naming intent.md", r.status === 2 && /intent\.md/.test(r.stderr), r.stdout + r.stderr);
      }
      {
        const dir = mk("no-plan", {});
        const r = run("python3", ["-I", script, "approve-plan", "--repo", repo, dir], repo);
        add(`${name}-approve-plan-refuses-missing-plan`, "exit 2", r.status === 2 && /plan\.md does not exist/.test(r.stderr), r.stdout + r.stderr);
        const d2 = mk("no-status", { "plan.md": "# Plan\n\nNo status here.\n" });
        const r2 = run("python3", ["-I", script, "approve-plan", "--repo", repo, d2], repo);
        add(`${name}-approve-plan-refuses-no-status`, "exit 2", r2.status === 2 && /no Status/.test(r2.stderr), r2.stdout + r2.stderr);
      }
      {
        const dir = mk("approver", { "plan.md": plan("draft") });
        const bad = run("python3", ["-I", script, "approve-plan", "--repo", repo, "--approver", "a\nStatus: rejected", dir], repo);
        add(`${name}-approve-plan-refuses-newline-name`, "exit 2 and the plan untouched", bad.status === 2 && /^Status: draft\.$/m.test(readFileSync(join(repo, dir, "plan.md"), "utf8")), bad.stdout + bad.stderr);
        const odd = run("python3", ["-I", script, "approve-plan", "--repo", repo, "--approver", "a\\1 \\g<0>", dir], repo);
        const text = readFileSync(join(repo, dir, "plan.md"), "utf8");
        add(`${name}-approve-plan-literal-name`, "a backslash name is written as is", odd.status === 0 && text.includes("Approver: a\\1 \\g<0>,") && /^Status: approved\.$/m.test(text), odd.stdout + odd.stderr + text);
      }
      {
        const dir = mk("bad-id", {}, { id: "bad" });
        at("malformed-id", dir, "no id and the slug names the branches", (o) => o.id === null && !o.branches.some((b) => b.includes("bad/")) && o.branches.includes("bad-id"));
        const r = run("python3", ["-I", script, "--repo", repo, "--json", "--id", "x/../y", dir], repo);
        let o = {}; try { o = JSON.parse(r.stdout); } catch { /* reported */ }
        add(`${name}-malformed-id-argument`, "a malformed --id is ignored", r.status === 0 && o.id === null && !JSON.stringify(o.branches).includes(".."), r.stdout + r.stderr);
      }
      {
        const dir = mk("own-id", {}, { id: "TDO-77" });
        const r = run("python3", ["-I", script, "--repo", repo, "--json", "--id", "TDO-99", dir], repo);
        let o = {}; try { o = JSON.parse(r.stdout); } catch { /* reported */ }
        add(`${name}-intent-id-beats-argument`, "the intent's own id wins over --id", o.id === "TDO-77" && o.branches.includes("TDO-77/build") && !JSON.stringify(o.branches).includes("TDO-99"), r.stdout + r.stderr);
        const bare = mk("no-own-id", {});
        const fm = join(repo, bare, "intent.md");
        writeFileSync(fm, readFileSync(fm, "utf8").replace(/^id:.*\n/m, ""));
        commit("drop the id");
        const r2 = run("python3", ["-I", script, "--repo", repo, "--json", "--id", "TDO-98", bare], repo);
        let o2 = {}; try { o2 = JSON.parse(r2.stdout); } catch { /* reported */ }
        add(`${name}-argument-fills-missing-id`, "--id is used when the intent has none", o2.id === "TDO-98", r2.stdout + r2.stderr);
      }
      {
        // A git that cannot run is a one-line exit 2 in the gate and the status script, never a traceback.
        const py = run("python3", ["-c", "import sys;print(sys.executable)"], repo).stdout.trim();
        const empty = join(base, "empty-path");
        mkdirSync(empty, { recursive: true });
        const dir = mk("no-git", { "plan.md": plan("approved") });
        const nogit = (args) => spawnSync(py, args, { cwd: repo, env: { ...ENV, PATH: empty }, encoding: "utf8", timeout: 60000 });
        const g = nogit(["-I", join(ROOT, "plugins", name, "scripts", "execute-gate.py"), `${dir}/plan.md`]);
        add(`${name}-gate-no-git-exits-2`, "exit 2, one line, no traceback", g.status === 2 && !/Traceback/.test(g.stderr), `${g.status} ${g.stderr}`);
        const st = nogit(["-I", script, "--repo", repo, "--json", dir]);
        add(`${name}-status-no-git-no-traceback`, "no traceback", !/Traceback/.test(st.stderr) && (st.status === 0 || st.status === 2), `${st.status} ${st.stderr}`);
      }
      if (name === "pro-ai-sdlc") {
        const dir = mk("plan-no-spec", { "plan.md": plan("draft") });
        at("plan-without-spec", dir, "spec is next, the plan does not skip it", (o) => state(o, "spec") === "todo" && o.next?.key === "spec");
      } else {
        for (const q of ['""', "''", '"  "']) {
          const dir = mk(`design-empty-${q.length}-${q.charCodeAt(0)}`, { "plan.md": plan("approved") }, { extra: `design: ${q}\n` });
          at(`level1-quoted-empty-design-${q.length}-${q.charCodeAt(0)}`, dir, "a design: line the gate sees as named keeps the build blocked", (o) => state(o, "design") !== "skipped" && state(o, "build") === "blocked");
          const g = run("python3", ["-I", join(ROOT, "plugins", name, "scripts", "execute-gate.py"), `${dir}/plan.md`], repo);
          add(`${name}-gate-refuses-quoted-empty-design-${q.length}-${q.charCodeAt(0)}`, "the gate refuses too", g.status === 1, g.stdout + g.stderr);
        }
        {
          // A draft plan never gets its approve button while the design is still to do.
          const dir = mk("draft-plan-no-design", { "plan.md": plan("draft") }, { risk: "medium" });
          at("draft-plan-design-todo", dir, "design is current: no approve, next is the design", (o) => state(o, "design") === "todo" && o.approve === null && o.next?.key === "design" && o.next.needsPerson === true);
        }
        for (const [slug, bad] of [["design-dotdot", "../x.md"], ["design-home", "~/x.md"]]) {
          const dir = mk(slug, {}, { extra: `design: ${bad}\n` });
          const r = run("python3", ["-I", script, "--repo", repo, "--json", dir], repo);
          let o = null; try { o = JSON.parse(r.stdout); } catch { /* reported */ }
          add(`${name}-bad-design-path-${slug}`, "exit 0, design blocked with a reason and no traceback", r.status === 0 && o && state(o, "design") === "blocked" && o.steps[0].reason.length > 0 && !/Traceback/.test(r.stderr), r.stdout + r.stderr);
        }
        {
          const dir = mk("design-symlink", {}, { extra: "design: docs/designs/link.md\n" });
          mkdirSync(join(repo, "docs/designs"), { recursive: true });
          try { symlinkSync("/etc/hosts", join(repo, "docs/designs/link.md")); } catch { /* no symlinks here */ }
          const r = run("python3", ["-I", script, "--repo", repo, "--json", dir], repo);
          let o = null; try { o = JSON.parse(r.stdout); } catch { /* reported */ }
          add(`${name}-bad-design-path-symlink`, "exit 0 with the design row blocked, or a clean exit 2", !/Traceback/.test(r.stderr) && ((r.status === 0 && o && state(o, "design") === "blocked" && /symlink/.test(o.steps[0].reason)) || r.status === 2), r.stdout + r.stderr);
        }
      }

      if (name === "pro-ai-sdlc") {
        at("level1-intent-only", low, `spec is next and a machine can run it`, (o) => o.level === 1 && o.next?.key === "spec" && o.next.needsPerson === false && o.next.command === "/pro-ai-sdlc:spec intent/TDO-1-low/intent.md" && !o.approve);
        at("branches-with-id", low, "id/build, folder and slug", (o) => JSON.stringify(o.branches) === JSON.stringify(["TDO-1/build", "TDO-1-low", "low"]));
        write(`${low}/spec.md`, "# Spec\n"); commit("spec");
        at("spec-written", low, "spec done and plan next", (o) => state(o, "spec") === "done" && o.next?.key === "plan" && o.next.command === "/pro-ai-sdlc:plan intent/TDO-1-low/spec.md");
        write(`${low}/plan.md`, plan("draft")); commit("plan");
        at("plan-draft-level1", low, "plan done, approvable, build blocked, no person needed at level 1", (o) => state(o, "plan") === "done" && o.approve?.commitFile === `${low}/plan.md` && o.next?.key === "build" && !!o.next.blocked && o.next.needsPerson === false && state(o, "build") === "blocked");
        {
          const { r, out } = statusAs(low, "the owner");
          const ok = out && validate(out, STATUS_SCHEMA).length === 0 && out.approver === "the owner" && out.approve?.args.join(" ") === `approve-plan ${low} --approver the owner`;
          add(`${name}-approver-in-approve-args`, "approve.args carry --approver and the output names it", ok, r.stdout + r.stderr);
          const call = run("python3", ["-I", join(ROOT, "plugins", name, out.approve.script), ...out.approve.args, "--repo", repo], repo);
          const text = readFileSync(join(repo, low, "plan.md"), "utf8");
          add(`${name}-approver-call-records-name`, "the returned call approves under that name", call.status === 0 && /^Approver: the owner, /m.test(text) && /^Status: approved\.$/m.test(text), call.stdout + call.stderr + text);
          git(repo, "checkout", "--", `${low}/plan.md`);
        }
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
        at("design-written-unreviewed", med, "design done, no approve button and next points back at the design", (o) => state(o, "design") === "done" && o.approve === null && o.next?.key === wantFirst && o.next.needsPerson === true && /no review/.test(o.steps[0].reason));
        r = d("reviewed", "TDO-2", "--open", "0", "--reviewers", "a,b");
        add(`${name}-review-design`, "exit 0", r.status === 0, r.stdout + r.stderr);
        commit("review recorded");
        at("design-reviewed", med, "design done, approve offered, plan next but blocked", (o) => state(o, "design") === "done" && o.next?.key === "plan" && !!o.next.blocked && o.next.needsPerson === true && o.approve?.label === "Approve design" && o.approve.commitFile === `${med}/design-record.json`);
        {
          // A repo that names its roles by convention: the git user holds none, the host's --approver does.
          const record = `${med}/design-record.json`;
          const roles = (po, eng) => REVIEW.replace("product_owner: [Pat Product]", `product_owner: [${po}]`).replace("engineer: [Eve Engineer]", `engineer: [${eng}]`);
          git(repo, "config", "user.name", "Someone Else");
          write("REVIEW.md", roles("the owner", "the owner"));
          commit("roles by convention");
          at("convention-roles-no-flag", med, "no approve button without --approver, and the reason says why", (o) => o.approve === null && o.approver === "Someone Else" && /holds none of the roles/.test(o.steps[0].reason));
          const withFlag = statusAs(med, "the owner");
          const o1 = withFlag.out;
          add(`${name}-convention-roles-approver-flag`, "approve offered for the owner with --name in its args",
            o1 && validate(o1, STATUS_SCHEMA).length === 0 && o1.approver === "the owner" && o1.approve?.label === "Approve design" && o1.approve.args.slice(-2).join(" ") === "--name the owner", withFlag.r.stdout + withFlag.r.stderr);
          const call = run("python3", ["-I", join(ROOT, "plugins", name, o1.approve.script), ...o1.approve.args], repo);
          const rec = JSON.parse(readFileSync(join(repo, record), "utf8"));
          add(`${name}-convention-roles-call-records-name`, "running the returned call records the approval under the owner", call.status === 0 && rec.approvals.length === 2 && rec.approvals.every((x) => x.name === "the owner"), call.stdout + call.stderr + JSON.stringify(rec));
          git(repo, "checkout", "--", record);
          // Only part of the roles: the reason names what the approver can approve and what needs someone else.
          write("REVIEW.md", roles("the owner", "Eve Engineer"));
          commit("roles split");
          const part = statusAs(med, "the owner").out;
          add(`${name}-convention-roles-partial`, "approve offered and the reason names both sides", part && !!part.approve && /the owner can approve as product_owner/.test(part.steps[0].reason) && /engineer needs someone else/.test(part.steps[0].reason), JSON.stringify(part));
          const none = statusAs(med, "Nobody Here");
          add(`${name}-approver-without-role`, "no button and a clear reason for an approver with no role", none.out && none.out.approve === null && none.out.approver === "Nobody Here" && /approver Nobody Here holds none of the roles/.test(none.out.steps[0].reason), none.r.stdout + none.r.stderr);
          git(repo, "config", "user.name", "Eve Engineer");
          write("REVIEW.md", REVIEW);
          commit("restore roles");
        }
        {
          // Roles: the button is absent where design.py approve would refuse.
          git(repo, "config", "user.name", "Nobody Here");
          at("design-reviewed-approver-without-role", med, "no approve button for a git user who holds no role", (o) => o.approve === null && o.next?.key === "design" && /holds none of the roles/.test(o.steps[0].reason));
          git(repo, "config", "user.name", "Eve Engineer");
          git(repo, "rm", "-q", "REVIEW.md");
          commit("drop REVIEW.md");
          at("design-reviewed-no-roles", med, "no approve button with no REVIEW.md on the default tip", (o) => o.approve === null && /REVIEW\.md/.test(o.steps[0].reason));
          write("REVIEW.md", REVIEW);
          commit("restore REVIEW.md");
          // Design awaiting approval with the plan already approved: next is the build, never the approved plan.
          write(`${med}/plan.md`, plan("approved"));
          commit("plan approved early");
          at("design-awaits-plan-approved", med, "approve is the design's and next is the blocked build", (o) => o.approve?.label === "Approve design" && o.next?.key === "build" && !!o.next.blocked && state(o, "plan") === "approved");
          git(repo, "rm", "-q", `${med}/plan.md`);
          commit("plan removed again");
        }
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
