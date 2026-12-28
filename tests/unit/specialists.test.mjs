import { test, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(ROOT, "plugins", "pro-ai-sdlc-egm", "scripts", "specialists.py");
const py = spawnSync("python3", ["--version"]);
const skip = py.error || py.status !== 0 ? "python3 is not installed" : false;
const MKT = "pro-dev-skillset";

const tmp = () => mkdtempSync(join(tmpdir(), "specialists-"));
const write = (p, body) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); };

function run(args, env, cwd) {
  const r = spawnSync("python3", [SCRIPT, ...args], {
    cwd: cwd || tmp(),
    encoding: "utf8",
    env: { ...process.env, PRO_DEV_SPECIALISTS_NO_CLI: "1", ...env },
  });
  return { code: r.status, err: r.stderr, out: r.stdout ? JSON.parse(r.stdout) : null };
}

const ARCH = {
  schemaVersion: 1, domain: "architecture", label: "Architecture", covers: "boundaries and failure",
  triggers: { paths: ["docs/designs/**"], keywords: ["retry", "idempotency", "outbox", "saga"] },
  design: { agent: "reviewer" }, review: { agent: "reviewer" },
};
const DATA = {
  schemaVersion: 1, domain: "data", label: "Data", covers: "schemas and migrations",
  triggers: { paths: ["**/migrations/**"], keywords: ["index", "partition key"] },
  design: { agent: "dba" }, review: { agent: "dba" },
};

// A fake plugin cache: plugins is {name: spec|raw string|null}, off lists disabled names.
function world(plugins, { off = [], catalog = false } = {}) {
  const base = tmp();
  const proot = join(base, "plugins");
  const home = join(base, "home");
  const repo = join(base, "repo");
  mkdirSync(repo, { recursive: true });
  mkdirSync(home, { recursive: true });
  const installed = {};
  for (const [name, spec] of Object.entries(plugins)) {
    const root = join(proot, "cache", MKT, name, "1.0.0");
    mkdirSync(join(root, "agents"), { recursive: true });
    for (const a of ["reviewer", "dba"]) writeFileSync(join(root, "agents", a + ".md"), "---\nname: " + a + "\n---\n");
    if (spec !== null) writeFileSync(join(root, "specialist.json"), typeof spec === "string" ? spec : JSON.stringify(spec));
    installed[`${name}@${MKT}`] = [{ scope: "user", installPath: root, version: "1.0.0" }];
  }
  write(join(proot, "installed_plugins.json"), JSON.stringify({ version: 2, plugins: installed }));
  const ep = {};
  for (const n of off) ep[`${n}@${MKT}`] = false;
  write(join(home, "settings.json"), JSON.stringify({ enabledPlugins: ep }));
  if (catalog) {
    const cat = join(base, "market");
    for (const [name, spec] of Object.entries(catalog)) {
      mkdirSync(join(cat, "plugins", name, "agents"), { recursive: true });
      writeFileSync(join(cat, "plugins", name, "agents", "reviewer.md"), "x");
      writeFileSync(join(cat, "plugins", name, "agents", "dba.md"), "x");
      writeFileSync(join(cat, "plugins", name, "specialist.json"), JSON.stringify(spec));
    }
    write(join(proot, "known_marketplaces.json"), JSON.stringify({ [MKT]: { installLocation: cat } }));
  }
  const env = { PRO_DEV_PLUGINS_ROOT: proot, PRO_DEV_CLAUDE_HOME: home };
  return { repo, env, base };
}

function git(repo, ...args) {
  const r = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
}
function gitRepo(repo) {
  git(repo, "init", "-q", "-b", "main");
  git(repo, "config", "user.email", "t@example.com");
  git(repo, "config", "user.name", "t");
  git(repo, "config", "commit.gpgsign", "false");
  write(join(repo, "README.md"), "hello\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "base");
  git(repo, "checkout", "-q", "-b", "feature");
}
function commit(repo, files) {
  for (const [p, body] of Object.entries(files)) write(join(repo, p), body);
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "change");
}

const DESIGN = "# Design\n\nA failed call is retried. The retry uses an idempotency key.\n";

test("zero specialists installed", { skip }, () => {
  const w = world({});
  write(join(w.repo, "d.md"), DESIGN);
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env);
  assert.equal(r.code, 0);
  assert.deepEqual(r.out.selected, []);
  assert.equal(r.out.catalog, "unavailable");
  assert.match(r.out.summary, /none installed/);
  assert.equal(run(["list", "--repo", w.repo], w.env).out.installed.length, 0);
});

test("one installed and relevant: a design naming retry and idempotency selects it", { skip }, () => {
  const w = world({ "pro-architecture": ARCH });
  write(join(w.repo, "d.md"), DESIGN);
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.equal(r.selected.length, 1);
  const s = r.selected[0];
  assert.equal(s.dispatch, "pro-architecture:reviewer");
  assert.equal(s.score, 2);
  assert.match(s.reasons[0], /keywords: retry, idempotency/);
  assert.match(r.summary, /^Specialists: architecture \(keywords: retry, idempotency\)/);
  const l = run(["list", "--repo", w.repo], w.env).out;
  assert.equal(l.source, "installed-json");
  assert.equal(l.installed[0].domain, "architecture");
  assert.equal(l.installed[0].design, "reviewer");
});

test("a design path match is enough and scores 3", { skip }, () => {
  const w = world({ "pro-architecture": ARCH });
  write(join(w.repo, "docs/designs/x.md"), "Plain words only.\n");
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "docs/designs/x.md"], w.env).out;
  assert.equal(r.selected[0].score, 3);
  assert.match(r.selected[0].reasons[0], /path docs\/designs\/x\.md matches docs\/designs\/\*\*/);
});

test("one keyword alone is not relevant", { skip }, () => {
  const w = world({ "pro-architecture": ARCH });
  write(join(w.repo, "d.md"), "We add a retry button label.\n");
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.deepEqual(r.selected, []);
  assert.deepEqual(r.notRelevant, [{ plugin: "pro-architecture", domain: "architecture" }]);
});

test("one installed but a CSS-only diff selects nothing", { skip }, () => {
  const w = world({ "pro-architecture": ARCH });
  gitRepo(w.repo);
  commit(w.repo, { "site/app.css": "a { color: red; }\n" });
  const r = run(["select", "--stage", "review", "--repo", w.repo, "--base", "main"], w.env).out;
  assert.deepEqual(r.selected, []);
  assert.match(r.summary, /none relevant to this change/);
});

test("several installed: both selected, ordered by score, --max defers", { skip }, () => {
  const w = world({ "pro-architecture": ARCH, "pro-data": DATA });
  gitRepo(w.repo);
  commit(w.repo, { "db/migrations/001.sql": "-- add index on orders\n-- retry the outbox relay\n" });
  const r = run(["select", "--stage", "review", "--repo", w.repo, "--base", "main"], w.env).out;
  assert.deepEqual(r.selected.map((s) => s.plugin), ["pro-data", "pro-architecture"]);
  assert.equal(r.selected[0].score, 3 + 1);
  assert.equal(r.selected[1].score, 2);
  const one = run(["select", "--stage", "review", "--repo", w.repo, "--base", "main", "--max", "1"], w.env).out;
  assert.deepEqual(one.selected.map((s) => s.plugin), ["pro-data"]);
  assert.deepEqual(one.deferred.map((s) => s.plugin), ["pro-architecture"]);
  assert.match(one.summary, /Deferred: architecture/);
});

test("review reads added lines only, not removed ones", { skip }, () => {
  const w = world({ "pro-architecture": ARCH });
  gitRepo(w.repo);
  commit(w.repo, { "notes.txt": "retry idempotency\n" });
  git(w.repo, "checkout", "-q", "-b", "next");
  commit(w.repo, { "notes.txt": "nothing\n" });
  const r = run(["select", "--stage", "review", "--repo", w.repo, "--base", "feature"], w.env).out;
  assert.deepEqual(r.selected, []);
});

test("--text counts as evidence", { skip }, () => {
  const w = world({ "pro-architecture": ARCH });
  gitRepo(w.repo);
  commit(w.repo, { "a.txt": "x\n" });
  const r = run(["select", "--stage", "review", "--repo", w.repo, "--base", "main", "--text", "adds a saga with retry"], w.env).out;
  assert.equal(r.selected.length, 1);
});

test("a path named in the design text counts", { skip }, () => {
  const w = world({ "pro-data": DATA });
  write(join(w.repo, "d.md"), "We touch db/migrations/002.sql and nothing else.\n");
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.equal(r.selected[0].plugin, "pro-data");
});

test("a disabled plugin is not selected and shows in notInstalled", { skip }, () => {
  const w = world({ "pro-architecture": ARCH }, { off: ["pro-architecture"], catalog: { "pro-architecture": ARCH } });
  write(join(w.repo, "d.md"), DESIGN);
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.deepEqual(r.selected, []);
  assert.equal(r.catalog, "found");
  assert.equal(r.notInstalled[0].plugin, "pro-architecture");
  assert.match(r.summary, /Not installed: architecture/);
});

test("a project settings file can disable a plugin", { skip }, () => {
  const w = world({ "pro-architecture": ARCH });
  write(join(w.repo, ".claude", "settings.local.json"), JSON.stringify({ enabledPlugins: { [`pro-architecture@${MKT}`]: false } }));
  assert.equal(run(["list", "--repo", w.repo], w.env).out.installed.length, 0);
});

test("a malformed specialist.json is reported and skipped", { skip }, () => {
  const w = world({ "pro-architecture": ARCH, "pro-data": "{ nope", "pro-bad": { ...DATA, design: { agent: "ghost" } } });
  const l = run(["list", "--repo", w.repo], w.env).out;
  assert.deepEqual(l.installed.map((s) => s.plugin), ["pro-architecture"]);
  assert.deepEqual(l.invalid.map((s) => s.plugin).sort(), ["pro-bad", "pro-data"]);
  assert.match(l.invalid.find((s) => s.plugin === "pro-bad").reason, /ghost/);
});

test("a plugin with no agent for the stage is never selected", { skip }, () => {
  const { design, ...reviewOnly } = ARCH;
  const w = world({ "pro-architecture": reviewOnly });
  write(join(w.repo, "d.md"), DESIGN);
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.deepEqual(r.selected, []);
});

test("the catalog comes from the repo when it is the marketplace", { skip }, () => {
  const w = world({});
  write(join(w.repo, ".claude-plugin", "marketplace.json"), JSON.stringify({ name: MKT, plugins: [] }));
  write(join(w.repo, "plugins", "pro-architecture", "specialist.json"), JSON.stringify(ARCH));
  write(join(w.repo, "plugins", "pro-architecture", "agents", "reviewer.md"), "x");
  write(join(w.repo, "d.md"), DESIGN);
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.equal(r.catalog, "found");
  assert.equal(r.notInstalled[0].domain, "architecture");
});

test("catalog unavailable gives empty notInstalled", { skip }, () => {
  const w = world({ "pro-architecture": ARCH });
  write(join(w.repo, "d.md"), DESIGN);
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.equal(r.catalog, "unavailable");
  assert.deepEqual(r.notInstalled, []);
});

test("plugins from other marketplaces are ignored", { skip }, () => {
  const w = world({});
  const root = join(w.base, "other");
  write(join(root, "specialist.json"), JSON.stringify(ARCH));
  write(join(root, "agents", "reviewer.md"), "x");
  write(join(w.base, "plugins", "installed_plugins.json"),
    JSON.stringify({ plugins: { "pro-architecture@elsewhere": [{ scope: "user", installPath: root }] } }));
  assert.equal(run(["list", "--repo", w.repo], w.env).out.installed.length, 0);
});

test("a project install only covers its own repo", { skip }, () => {
  const w = world({});
  const root = join(w.base, "p");
  write(join(root, "specialist.json"), JSON.stringify(ARCH));
  write(join(root, "agents", "reviewer.md"), "x");
  const rec = (pp) => JSON.stringify({ plugins: { [`pro-architecture@${MKT}`]: [{ scope: "project", projectPath: pp, installPath: root }] } });
  write(join(w.base, "plugins", "installed_plugins.json"), rec(join(w.base, "elsewhere")));
  assert.equal(run(["list", "--repo", w.repo], w.env).out.installed.length, 0);
  write(join(w.base, "plugins", "installed_plugins.json"), rec(w.repo));
  assert.equal(run(["list", "--repo", w.repo], w.env).out.installed.length, 1);
});

test("bad arguments exit 2 with one stderr line", { skip }, () => {
  const w = world({});
  for (const args of [[], ["bogus"], ["select"], ["select", "--stage", "design"],
    ["select", "--stage", "nope", "--target", "x"], ["select", "--stage", "design", "--base", "main"],
    ["select", "--stage", "design", "--target", "x", "--max", "0"], ["list", "--wat"]]) {
    const r = spawnSync("python3", [SCRIPT, ...args], { encoding: "utf8", env: { ...process.env, ...w.env, PRO_DEV_SPECIALISTS_NO_CLI: "1" } });
    assert.equal(r.status, 2, args.join(" "));
    assert.equal(r.stderr.trim().split("\n").length, 1, args.join(" "));
    assert.equal(r.stdout, "");
  }
});

test("the real pro-architecture specialist.json is valid", () => {
  const dir = join(ROOT, "plugins", "pro-architecture");
  const d = JSON.parse(readFileSync(join(dir, "specialist.json"), "utf8"));
  assert.equal(d.schemaVersion, 1);
  assert.equal(d.domain, "architecture");
  assert.ok(d.triggers.paths.length && d.triggers.keywords.length);
  for (const stage of ["design", "review"]) assert.ok(existsSync(join(dir, "agents", d[stage].agent + ".md")));
});

test("the real catalog selects architecture for a CSS-free design and nothing for copy", { skip }, () => {
  const w = world({});
  const r = run(["select", "--stage", "design", "--repo", ROOT, "--target", "tests/fixtures/order-service/docs/designs/order-workflow.md"], w.env).out;
  assert.equal(r.catalog, "found");
  assert.equal(r.notInstalled[0].plugin, "pro-architecture");
  const t = tmp();
  write(join(t, "copy.md"), "Change the button color and the heading copy.\n");
  const q = run(["select", "--stage", "design", "--repo", ROOT, "--target", join(t, "copy.md")], w.env).out;
  assert.deepEqual(q.notInstalled, []);
});

// A discovery block (capability discovery, ADR-0034) adds relevance on top of the path and keyword rule.
const DISC = {
  intents: ["Why is this query so slow?", "Which index should I add?", "Design the schema for orders.", "Walk through this execution plan.",
    "Should we use a graph database?", "Fix the deadlocks between these transactions.", "Plan a restore test for the backups.", "Model tenants in one database."],
  negatives: ["Add a rollback button to the page.", "Rename the index page.", "Write a project execution plan.", "Roll back the last commit.", "Split the work into milestones."],
  strong: ["slow query", "execution plan"], weak: [], stack: [],
};
const DBD = { ...DATA, discovery: DISC };
const SLOW = "# Design\n\nThe report is a slow query. We read the execution plan before changing anything.\n";

test("a discovery block makes a design relevant when no path or two keywords match", { skip }, () => {
  const w = world({ "pro-data": DBD });
  write(join(w.repo, "d.md"), SLOW);
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.equal(r.selected.length, 1);
  assert.match(r.selected[0].reasons.join(" "), /discovery: mentions "slow query"/);
});

test("without a discovery block the same design selects nothing", { skip }, () => {
  const w = world({ "pro-data": DATA });
  write(join(w.repo, "d.md"), SLOW);
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.deepEqual(r.selected, []);
});

test("an ordinary design still selects nothing with a discovery block", { skip }, () => {
  const w = world({ "pro-data": DBD });
  write(join(w.repo, "d.md"), "# Design\n\nChange the button color and add a rollback button on the index page.\n");
  const r = run(["select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], w.env).out;
  assert.deepEqual(r.selected, []);
});

test("select works when capability_match.py is missing", { skip }, () => {
  const w = world({ "pro-data": DBD });
  const lone = tmp();
  writeFileSync(join(lone, "specialists.py"), readFileSync(SCRIPT, "utf8"));
  write(join(w.repo, "d.md"), SLOW + "\nThe partition key and the index change.\n");
  const r = spawnSync("python3", [join(lone, "specialists.py"), "select", "--stage", "design", "--repo", w.repo, "--target", "d.md"], {
    encoding: "utf8", env: { ...process.env, PRO_DEV_SPECIALISTS_NO_CLI: "1", ...w.env },
  });
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.selected.length, 1);
  assert.doesNotMatch(out.selected[0].reasons.join(" "), /discovery/);
});
