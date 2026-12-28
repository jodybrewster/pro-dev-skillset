#!/usr/bin/env node
// Behaviour test for pro-quality's docs drift guard (scripts/docs-drift-guard.py) and the
// repo-local check script it ships as a template (templates/docs-drift-check.py).
// Every case builds a throwaway git repo and drives the script the way its caller does:
// the hook gets a JSON payload on stdin, the check script runs with cwd at the repo.
//
//   node tests/docs-drift.mjs
//
// Also exported as runDocsDriftCases() for tests/check.mjs.
//
//   guard                fires                   quiet
//   warn / enforce       d2, d3, d6, d11         d1 (no map), d4 (doc changed), d5 (glob doc)
//   escape               d6 (denied w/o trailer) d7 (trailer clears); d7b, d7c do not clear
//   exclude / globs      d9 (deleted code)       d8 (excluded), d8b (prefix only)
//   range                d10 (map deleted), d12  d13 (no map anywhere)
//   commands             d14 gh, d15 az          d16 git commit, d17 not a repo
//   mode                 d18 override enforce    d19 override warn
//   bad map              d20 (says not checked)
//   --check              d21 (exit 1)            d22 (exit 0), d23 (no map exit 0), d24 (exit 2)
//   floor guard          d25 (az repos pr create acts)
//   check script         c1-c20 (env, routes, paths, scripts, generated, config)

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUARD = join(ROOT, "plugins", "pro-quality", "scripts", "docs-drift-guard.py");
const FLOOR = join(ROOT, "plugins", "pro-quality", "scripts", "floor-guard.py");
const CHECK = join(ROOT, "plugins", "pro-quality", "templates", "docs-drift-check.py");

const MAP = { docsDrift: { map: [
  { code: ["apps/web/app/api/**"], docs: ["docs/architecture/api.md"], exclude: ["**/*.test.ts"] },
  { code: "apps/web/lib/env.ts", docs: ["docs/settings.md", "docs/operations/**"] },
] } };
const cfg = (o) => JSON.stringify(o, null, 2) + "\n";
const BASE = {
  "README.md": "hi\n", "docs/architecture/api.md": "api\n", "docs/settings.md": "settings\n",
  "apps/web/app/api/x/route.ts": "export const a = 1;\n", "apps/web/lib/env.ts": "export const b = 1;\n",
  ".claude/pro-dev.json": cfg(MAP),
};

export function runDocsDriftCases() {
  const out = { skipped: null, results: [] };
  if (spawnSync("python3", ["--version"], { stdio: "ignore" }).error) return { ...out, skipped: "python3 not found on PATH" };
  if (spawnSync("git", ["--version"], { stdio: "ignore" }).error) return { ...out, skipped: "git not found on PATH" };

  const sandbox = realpathSync(mkdtempSync(join(tmpdir(), "docs-drift-")));
  const home = join(sandbox, "home");
  mkdirSync(home, { recursive: true });
  const env0 = {
    ...process.env, HOME: home, USERPROFILE: home, PYTHONDONTWRITEBYTECODE: "1",
    GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null",
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com",
  };
  delete env0.CLAUDE_GUARD_DIR;
  let n = 0;
  const sh = (cwd, ...args) => spawnSync("git", args, { cwd, encoding: "utf8", env: env0 });
  const put = (repo, files) => {
    for (const [p, c] of Object.entries(files)) {
      const f = join(repo, p);
      if (c === null) { rmSync(f, { force: true }); continue; }
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, c);
    }
  };
  const commit = (repo, files, msg) => { put(repo, files); sh(repo, "add", "-A"); sh(repo, "commit", "-q", "-m", msg); };
  const scen = (commits, base = BASE) => {
    const repo = join(sandbox, `r${++n}`);
    mkdirSync(repo, { recursive: true });
    sh(repo, "init", "-q", "-b", "main");
    commit(repo, base, "init");
    sh(repo, "checkout", "-q", "-b", "feat");
    commits.forEach((c, i) => commit(repo, c.files, c.msg || `c${i}`));
    return repo;
  };
  const one = (files, msg, base) => scen([{ files, msg }], base);
  const add = (id, expect, r, ok) => out.results.push({ id, expect, ok: !!ok, reason: ok ? "" : `status ${r.status} stdout ${String(r.stdout).slice(0, 300)} stderr ${String(r.stderr).slice(0, 200)}` });

  const run = (script, command, { cwd, mode, modeHook, argv = [], raw = null } = {}) => {
    const gdir = join(sandbox, `g${++n}`);
    mkdirSync(gdir, { recursive: true });
    if (mode) writeFileSync(join(gdir, "mode"), mode + "\n");
    if (modeHook) writeFileSync(join(gdir, "mode.docs-drift"), modeHook + "\n");
    const input = raw !== null ? raw : JSON.stringify({ tool_name: "Bash", cwd, tool_input: { command } });
    const r = spawnSync("python3", [script, ...argv], { input, cwd, encoding: "utf8", timeout: 30_000, env: { ...env0, CLAUDE_GUARD_DIR: gdir } });
    let json = null;
    try { json = r.stdout.trim() ? JSON.parse(r.stdout) : null; } catch { /* plain text */ }
    let log = "";
    try { log = readFileSync(join(gdir, "warn.log"), "utf8"); } catch { /* none */ }
    const h = json?.hookSpecificOutput || {};
    return { status: r.status, stdout: r.stdout, stderr: r.stderr, log, text: json?.systemMessage ?? h.permissionDecisionReason ?? "", ctx: h.additionalContext || "", deny: h.permissionDecision === "deny" };
  };
  const push = (repo, o = {}) => run(GUARD, "git push", { cwd: repo, ...o });
  const quiet = (r) => r.status === 0 && !r.stdout.trim();
  const warned = (r) => r.status === 0 && !r.deny && /warn mode/.test(r.text) && r.ctx.includes("docs/architecture/api.md") && /docs-drift\twould-deny/.test(r.log);

  try {
    // ---- the guard ----------------------------------------------------------
    let r = push(one({ "src/a.js": "x\n" }, "no map", { "README.md": "hi\n", "src/a.js": "y\n" }));
    add("d1 a repo with no map is silent", "silent", r, quiet(r) && r.log === "");

    const CODE = { "apps/web/app/api/x/route.ts": "export const a = 2;\n" };
    r = push(one(CODE, "api"));
    add("d2 code changed and no doc: warn names the code and the doc", "warn", r, warned(r) && r.text.includes("apps/web/app/api/x/route.ts"));
    r = push(one({ "apps/web/app/api/y/z/route.ts": "export const q = 1;\n", "apps/web/app/api/x/route.ts": "export const a = 3;\n" }, "api"));
    add("d3 several changed files are listed and the entry is named once", "warn", r, warned(r) && (r.text.match(/docs-drift {2}/g) || []).length === 1 && r.text.includes("route.ts, "));
    r = push(one({ ...CODE, "docs/architecture/api.md": "api v2\n" }, "api and doc"));
    add("d4 code with its doc is silent", "silent", r, quiet(r));
    r = push(one({ "apps/web/lib/env.ts": "export const b = 2;\n", "docs/operations/settings.md": "s\n" }, "env and a doc under a docs glob"));
    add("d5 a doc matched by a glob counts", "silent", r, quiet(r));

    r = push(one(CODE, "api"), { mode: "enforce" });
    add("d6 enforce denies and names both ways to clear it", "deny", r, r.deny && r.text.includes("docs/architecture/api.md") && /docs-drift-allow:/.test(r.text) && /update the named doc/.test(r.text));
    r = push(one(CODE, "api\n\ndocs-drift-allow: internal rename, no behaviour change"), { mode: "enforce" });
    add("d7 a docs-drift-allow line clears it and says so", "allowed", r, !r.deny && r.status === 0 && /docs-drift-allow/.test(r.text) && /internal rename/.test(r.text) && /docs-drift\tallowed/.test(r.log));
    r = push(one(CODE, "api\n\ndocs-drift-allow:"), { mode: "enforce" });
    add("d7b a docs-drift-allow line with no reason clears nothing", "deny", r, r.deny);
    r = push(one(CODE, "api\n\ndocs-drift-allow:nospace"), { mode: "enforce" });
    add("d7c the line form needs a space after the colon", "deny", r, r.deny);

    r = push(one({ "apps/web/app/api/x/route.test.ts": "t\n" }, "test only"));
    add("d8 an excluded file alone is silent", "silent", r, quiet(r));
    r = push(one({ "apps/web/app/apiary/route.ts": "z\n" }, "sibling folder"));
    add("d8b a folder that only shares a prefix does not match ** globs", "silent", r, quiet(r));
    r = push(one({ "apps/web/app/api/x/route.ts": null }, "delete"));
    add("d9 a deleted code file counts", "warn", r, warned(r));

    const noMap = { ".claude/pro-dev.json": "{}\n" };
    r = push(scen([{ files: { ...noMap, "README.md": "r\n" }, msg: "drop the map" }, { files: CODE, msg: "api" }]), { mode: "enforce" });
    add("d10 a branch that deletes the map is still held to the one at the merge base", "deny", r, r.deny);
    const base0 = { "README.md": "hi\n", "docs/architecture/api.md": "api\n", "apps/web/app/api/x/route.ts": "a\n" };
    r = push(scen([{ files: { "src/n.js": "1\n" }, msg: "feat" }], base0));
    add("d13 a repo with no map at the merge base and none at the tip is silent", "silent", r, quiet(r));
    r = push(scen([{ files: { ".claude/pro-dev.json": cfg(MAP) }, msg: "add the map" }, { files: CODE, msg: "api" }], base0));
    add("d12 a map added on the branch applies to the branch", "warn", r, warned(r));

    r = push(one(CODE, "api"), { mode: "enforce", modeHook: "warn" });
    add("d19 mode.docs-drift=warn overrides mode=enforce", "warn", r, warned(r));
    r = push(one(CODE, "api"), { mode: "warn", modeHook: "enforce" });
    add("d18 mode.docs-drift=enforce overrides mode=warn", "deny", r, r.deny);
    r = push(one(CODE, "api"), { mode: "enforce" });
    add("d11 the global mode file applies and the deny is logged", "deny", r, r.deny && /docs-drift\tdeny/.test(r.log));

    const repoC = one(CODE, "api");
    r = run(GUARD, "gh pr create --title x --body y", { cwd: repoC });
    add("d14 gh pr create acts", "warn", r, warned(r));
    r = run(GUARD, "az repos pr create --title x", { cwd: repoC });
    add("d15 az repos pr create acts (Azure DevOps)", "warn", r, warned(r));
    r = run(GUARD, "git commit -m x", { cwd: repoC });
    add("d16 git commit is silent", "silent", r, quiet(r));
    r = run(GUARD, "git push --dry-run", { cwd: repoC });
    add("d16b git push --dry-run is silent", "silent", r, quiet(r));
    r = run(GUARD, "git push", { cwd: sandbox });
    add("d17 a cwd that is not a repo is silent", "silent", r, quiet(r));
    r = run(GUARD, null, { cwd: repoC, raw: "not json" });
    add("d17b a bad payload exits 0 with no output", "silent", r, quiet(r));

    r = push(one({ ...CODE, ".claude/pro-dev.json": cfg({ docsDrift: { map: [{ code: "src/**" }] } }) }, "bad map"));
    add("d20 an invalid map allows and says the docs were not checked", "not checked", r, r.status === 0 && !r.deny && /not checked/.test(r.text) && /could-not-run/.test(r.log));
    r = push(one({ ".claude/pro-dev.json": "{oops" }, "bad json"));
    add("d20b a map that is not JSON allows and says the docs were not checked", "not checked", r, r.status === 0 && !r.deny && /not checked/.test(r.text));

    r = run(GUARD, null, { cwd: one(CODE, "api"), argv: ["--check"] });
    add("d21 --check exits 1 on a finding", "exit 1", r, r.status === 1 && /docs\/architecture\/api\.md/.test(r.stdout));
    r = run(GUARD, null, { cwd: one({ ...CODE, "docs/architecture/api.md": "v2\n" }, "api"), argv: ["--check"] });
    add("d22 --check exits 0 when the doc changed", "exit 0", r, r.status === 0 && /clean/.test(r.stdout));
    r = run(GUARD, null, { cwd: one({ "x.js": "1\n" }, "x", { "README.md": "hi\n" }), argv: ["--check"] });
    add("d23 --check with no map exits 0 and says so", "exit 0", r, r.status === 0 && /no docsDrift\.map/.test(r.stdout));
    r = run(GUARD, null, { cwd: sandbox, argv: ["--check"] });
    add("d24 --check outside a repo exits 2", "exit 2", r, r.status === 2 && /could not check/.test(r.stderr));
    r = run(GUARD, null, { cwd: one(CODE, "api\n\ndocs-drift-allow: ok"), argv: ["--check"] });
    add("d24b --check honours the docs-drift-allow line", "exit 0", r, r.status === 0 && /allowed/.test(r.stdout));
    {
      const wt = one({ "README.md": "hi\n" }, "readme");
      put(wt, CODE);
      r = run(GUARD, null, { cwd: wt, argv: ["--check", "--worktree"] });
      add("d24c --check --worktree sees an uncommitted code change", "exit 1", r, r.status === 1);
    }

    r = run(FLOOR, "az repos pr create --title x", { cwd: one({ "src/app.js": "// eslint-disable-next-line\n" }, "bad", { "README.md": "hi\n", "src/app.js": "a\n" }) });
    add("d25 the floor guard acts on az repos pr create", "fired", r, r.status === 0 && /silenced-checker/.test(r.text));

    // ---- the check script -----------------------------------------------------
    const chk = (files, checks, argv = []) => {
      const repo = scen([], { "README.md": "x\n", ...files, ".claude/pro-dev.json": cfg({ docsDrift: { checks } }) });
      const res = spawnSync("python3", [CHECK, ...argv], { cwd: repo, encoding: "utf8", timeout: 30_000, env: env0 });
      return { status: res.status, stdout: res.stdout, stderr: res.stderr };
    };
    const ENVTS = "const a = process.env.API_URL;\nconst b = process.env.SECRET_KEY;\nconst c = process.env.NODE_ENV;\n";
    r = chk({ "src/env.ts": ENVTS, ".env.example": "API_URL=x\n" }, { env: [{ code: "src/env.ts", example: ".env.example", ignore: ["NODE_ENV"] }] });
    add("c1 env: a setting missing from the example file is a finding with file and line", "exit 1", r, r.status === 1 && /src\/env\.ts:2: env: SECRET_KEY/.test(r.stdout) && !/NODE_ENV/.test(r.stdout));
    r = chk({ "src/env.ts": ENVTS, ".env.example": "API_URL=x\n# SECRET_KEY=\n" }, { env: [{ code: "src/env.ts", example: ".env.example", ignore: ["NODE_ENV"] }] });
    add("c2 env: a commented example line counts as documented", "exit 0", r, r.status === 0 && /clean/.test(r.stdout));
    r = chk({ "src/env.ts": ENVTS, ".env.example": "API_URL=x\nSECRET_KEY=y\nOLD_NAME=z\n" }, { env: [{ code: "src/env.ts", example: ".env.example", ignore: ["NODE_ENV"], stale: true }] });
    add("c3 env: stale reports a name nothing reads", "exit 1", r, r.status === 1 && /OLD_NAME/.test(r.stdout));

    const NEXT = { "app/api/users/route.ts": "x\n", "app/api/users/[id]/route.ts": "x\n", "app/(site)/page.tsx": "x\n", "app/api/health/route.ts": "x\n" };
    const RT = { routes: [{ style: "next-app", root: "app", only: "/api", docs: ["docs/api.md"] }] };
    r = chk({ ...NEXT, "docs/api.md": "`GET /api/users` and `/api/users/:id`\n" }, RT);
    add("c4 routes: a route missing from the doc is a finding, :id matches [id]", "exit 1", r, r.status === 1 && /route \/api\/health/.test(r.stdout) && !/users/.test(r.stdout));
    r = chk({ ...NEXT, "docs/api.md": "/api/users /api/users/{id} /api/health\n" }, RT);
    add("c5 routes: every route documented is clean", "exit 0", r, r.status === 0);
    r = chk({ ...NEXT, "docs/api.md": "/api/users /api/users/{id} /api/health /api/gone\n" }, { routes: [{ ...RT.routes[0], stale: true }] });
    add("c6 routes: stale reports a documented route the code lacks", "exit 1", r, r.status === 1 && /\/api\/gone/.test(r.stdout));
    r = chk({ "src/app.py": '@app.route("/v1/items")\n@app.route("/v1/items/<id>")\n', "docs/api.md": "/v1/items\n" }, { routes: [{ style: "regex", files: ["src/**/*.py"], pattern: '@app\\.route\\("([^"]+)"', docs: ["docs/api.md"] }] });
    add("c7 routes: the regex style reads another framework", "exit 1", r, r.status === 1 && /route \/v1\/items\/<id>/.test(r.stdout));

    const PATHS = { paths: [{ docs: ["README.md", "docs/**/*.md"] }] };
    r = chk({ "docs/a.md": "See [b](b.md) and [c](./missing.md) and [web](https://x.io/y) and [t](#top).\n", "docs/b.md": "b\n" }, PATHS);
    add("c8 paths: a dead relative link is a finding, URLs and anchors are not", "exit 1", r, r.status === 1 && /docs\/a\.md:1: paths: link target \.\/missing\.md/.test(r.stdout) && (r.stdout.match(/ paths: /g) || []).length === 1);
    r = chk({ "src/real.ts": "x\n", "docs/a.md": "Edit `src/real.ts` and `src/gone.ts`, not `nodir/x.ts` or `src/*.ts` or `/api/x`.\n" }, PATHS);
    add("c9 paths: a dead inline path is a finding when its first folder exists, an example path is not", "exit 1", r, r.status === 1 && /src\/gone\.ts/.test(r.stdout) && !/nodir|real\.ts|api\/x/.test(r.stdout));
    r = chk({ "docs/a.md": "```\ncat src/gone.ts\n```\n", "src/real.ts": "x\n" }, PATHS);
    add("c10 paths: fenced blocks are skipped", "exit 0", r, r.status === 0);
    r = chk({ "docs/a.md": "Edit `src/gone.ts`.\n", "src/real.ts": "x\n" }, { paths: [{ docs: ["docs/**/*.md"], ignore: ["src/gone.ts"] }] });
    add("c11 paths: ignore clears a path", "exit 0", r, r.status === 0);

    const PKG = { "package.json": JSON.stringify({ scripts: { dev: "x", "docs:build": "y" } }), "apps/web/package.json": JSON.stringify({ scripts: { lint: "z" } }) };
    r = chk({ ...PKG, "README.md": "Run `npm run dev`, `npm run docs:build`, `npm run lint -w web`, `npm run -w web lint` and `npm run docs:gen`.\n" }, { scripts: [{ docs: ["README.md"] }] });
    add("c12 scripts: a documented script that no package.json has is a finding", "exit 1", r, r.status === 1 && /docs:gen/.test(r.stdout) && (r.stdout.match(/ scripts: /g) || []).length === 1);
    r = chk({ ...PKG, "README.md": "Run `npm test` and `npm install`.\n" }, { scripts: [{ docs: ["README.md"] }] });
    add("c13 scripts: npm built-ins are not scripts", "exit 0", r, r.status === 0);

    const GEN = { "docs/out.txt": "old\n", "gen.py": "open('docs/out.txt','w',newline='').write('new\\n')\n" };
    const G = { generated: [{ command: "python3 gen.py", paths: ["docs/"] }] };
    r = chk(GEN, G);
    add("c14 generated: skipped without --generated", "exit 0", r, r.status === 0 && /skipped/.test(r.stdout));
    r = chk(GEN, G, ["--generated"]);
    add("c15 generated: output that differs from git is a finding", "exit 1", r, r.status === 1 && /out of date/.test(r.stdout));
    r = chk({ ...GEN, "docs/out.txt": "new\n" }, G, ["--generated"]);
    add("c16 generated: output that matches git is clean", "exit 0", r, r.status === 0);

    r = chk({}, { bogus: [{}] });
    add("c17 a check name it does not know exits 2", "exit 2", r, r.status === 2 && /not a known check/.test(r.stderr));
    r = chk({}, { env: [{ code: "src/env.ts", example: "nope.example" }] });
    add("c18 a missing example file exits 2", "exit 2", r, r.status === 2);
    {
      const repo = scen([], { "README.md": "x\n" });
      const res = spawnSync("python3", [CHECK], { cwd: repo, encoding: "utf8", env: env0 });
      add("c19 no config file exits 2 and says so", "exit 2", res, res.status === 2 && /not found/.test(res.stderr));
      const repo2 = scen([], { "README.md": "x\n", ".claude/pro-dev.json": "{}\n" });
      const res2 = spawnSync("python3", [CHECK], { cwd: repo2, encoding: "utf8", env: env0 });
      add("c20 a config with no checks exits 0 and says so", "exit 0", res2, res2.status === 0 && /no checks configured/.test(res2.stdout));
    }
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("docs-drift.mjs")) {
  const { skipped, results } = runDocsDriftCases();
  if (skipped) { console.log(`skipped: ${skipped}`); process.exit(0); }
  let bad = 0;
  for (const r of results) { if (!r.ok) { bad++; console.log(`FAIL ${r.id}: expected ${r.expect} - ${r.reason}`); } }
  console.log(`${results.length - bad}/${results.length} docs drift cases passed`);
  process.exit(bad ? 1 : 0);
}
