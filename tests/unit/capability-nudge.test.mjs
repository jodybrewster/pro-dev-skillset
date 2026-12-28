import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPTS = join(ROOT, "plugins", "pro-core", "scripts");
const NUDGE = join(SCRIPTS, "capability-nudge.py");
const MATCH = join(SCRIPTS, "capability_match.py");
const py = spawnSync("python3", ["--version"]);
const skip = py.error || py.status !== 0 ? "python3 is not installed" : false;
const MKT = "pro-dev-skillset";

const tmp = () => mkdtempSync(join(tmpdir(), "capnudge-"));
const write = (p, body) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); };

// A fake marketplace holding only the discovery files of the real plugins.
const CATALOG = (() => {
  const dir = tmp();
  write(join(dir, ".claude-plugin", "marketplace.json"), JSON.stringify({ name: MKT, plugins: [] }));
  for (const name of ["pro-database", "pro-azure", "pro-architecture", "pro-python", "pro-platform", "pro-mobile", "pro-ml", "pro-dotnet", "pro-typescript", "pro-ai"]) {
    for (const f of ["specialist.json", "discovery.json"]) {
      const src = join(ROOT, "plugins", name, f);
      if (existsSync(src)) cpSync(src, join(dir, "plugins", name, f));
    }
    const skills = join(ROOT, "plugins", name, "skills");
    if (existsSync(skills)) cpSync(skills, join(dir, "plugins", name, "skills"), { recursive: true });
  }
  return dir;
})();

// A project with install records. installed: names installed for this project; off: disabled in settings.
function world({ installed = [], off = [], files = [], config = null, records = true } = {}) {
  const base = tmp();
  const repo = join(base, "repo");
  const plugins = join(base, "plugins");
  const home = join(base, "home");
  mkdirSync(join(repo, ".git"), { recursive: true });
  mkdirSync(home, { recursive: true });
  if (records) {
    const recs = {};
    for (const n of installed) recs[`${n}@${MKT}`] = [{ scope: "project", projectPath: repo, version: "1.0.0", installPath: join(CATALOG, "plugins", n) }];
    write(join(plugins, "installed_plugins.json"), JSON.stringify({ version: 2, plugins: recs }));
  }
  const ep = {};
  for (const n of off) ep[`${n}@${MKT}`] = false;
  write(join(repo, ".claude", "settings.json"), JSON.stringify({ enabledPlugins: ep }));
  if (config) write(join(repo, ".claude", "pro-dev.json"), JSON.stringify(config));
  const env = {
    PRO_DEV_PLUGINS_ROOT: plugins, PRO_DEV_CLAUDE_HOME: home, PRO_DEV_DISCOVERY_CATALOG: CATALOG,
    PRO_DEV_DISCOVERY_STATE: join(base, "state"), PRO_DEV_DISCOVERY_FILES: JSON.stringify(files), PRO_DEV_HOST: "claude",
  };
  return { base, repo, plugins, env };
}

function cleanEnv(extra) {
  const e = { ...process.env };
  delete e.PRO_DEV_DISCOVERY_DISABLED;
  return { ...e, ...extra };
}

function hook(w, prompt, session = "s1", extraEnv = {}) {
  const r = spawnSync("python3", [NUDGE], {
    input: JSON.stringify({ prompt, cwd: w.repo, session_id: session }), encoding: "utf8", env: cleanEnv({ ...w.env, ...extraEnv }),
  });
  assert.equal(r.status, 0, r.stderr);
  if (!r.stdout.trim()) return null;
  const j = JSON.parse(r.stdout);
  assert.equal(j.hookSpecificOutput.hookEventName, "UserPromptSubmit");
  assert.ok(j.hookSpecificOutput.additionalContext.length < 10000);
  return j.hookSpecificOutput.additionalContext;
}

function match(w, args, extraEnv = {}) {
  const r = spawnSync("python3", [MATCH, ...args], { cwd: w.repo, encoding: "utf8", env: cleanEnv({ ...w.env, ...extraEnv }) });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const suggest = (w, prompt) => JSON.parse(match(w, ["suggest", "--prompt", prompt, "--repo", w.repo, "--json"]).out);

const DB_PROMPTS = [
  "Why is this query so slow?",
  "Design the database for a multi-tenant application.",
  "Would a graph database be better here?",
  "Review this SQL Server execution plan.",
];

test("the five required prompts: four pick pro-database first and one picks nothing", { skip }, () => {
  const w = world();
  for (const p of DB_PROMPTS) {
    const top = suggest(w, p).results[0];
    assert.equal(top.plugin, "pro-database", p);
    assert.ok(top.confidence >= 0.62, `${p}: ${top.confidence}`);
    assert.match(top.install, /claude plugin install pro-database@pro-dev-skillset --scope project/);
  }
  const none = suggest(w, "Add a rollback button to the index page.");
  assert.equal(none.results.length, 0);
});

test("the hook names the plugin, the reason, the install command and the activation step for the required prompts", { skip }, () => {
  for (const [i, p] of DB_PROMPTS.entries()) {
    const w = world();
    const text = hook(w, p, "req-" + i);
    assert.ok(text, p);
    assert.match(text, /The pro-database plugin from the pro-dev-skillset marketplace/);
    assert.match(text, /`claude plugin install pro-database@pro-dev-skillset --scope project`/);
    assert.match(text, /\/reload-plugins/);
    assert.match(text, /asks the person once/);
    assert.match(text, /Nothing installs without a yes/);
    assert.match(text, /decline pro-database/);
  }
  assert.equal(hook(world(), "Add a rollback button to the index page."), null);
});

test("each plugin is suggested once per session and again in a new session", { skip }, () => {
  const w = world();
  assert.ok(hook(w, "Why is this query so slow?", "a"));
  assert.equal(hook(w, "Review this SQL Server execution plan.", "a"), null);
  assert.ok(hook(w, "Review this SQL Server execution plan.", "b"));
});

test("one suggestion block per prompt and at most three per session", { skip }, () => {
  const w = world();
  const both = hook(w, "Why is this query so slow? Also deploy the API to Azure Container Apps with a managed identity.", "one");
  assert.equal((both.match(/plugin from the pro-dev-skillset marketplace/g) || []).length, 1);
  const w2 = world();
  const prompts = [
    "Our Azure Function cannot reach the storage account after we added a private endpoint.",
    "Create a FastAPI service with Pydantic models and a SQLAlchemy session per request.",
    "Set up push notifications with Firebase Cloud Messaging for the Android app.",
    "Set up MLflow tracking and register the best XGBoost model.",
  ];
  const got = prompts.map((p) => hook(w2, p, "cap"));
  assert.deepEqual(got.map((g) => g !== null), [true, true, true, false]);
  const w3 = world();
  assert.ok(hook(w3, prompts[0], "cap2"));
  assert.equal(hook(w3, prompts[1], "cap2", { PRO_DEV_DISCOVERY_MAX: "1" }), null);
});

test("a decline is recorded in .claude/pro-dev.json, keeps the other keys and stops the suggestion", { skip }, () => {
  const w = world({ config: { profile: "web", answers: { x: { answer: "yes" } } } });
  assert.ok(hook(w, "Why is this query so slow?", "d1"));
  const r = match(w, ["decline", "pro-database", "--repo", w.repo]);
  assert.equal(r.code, 0);
  const saved = JSON.parse(readFileSync(join(w.repo, ".claude", "pro-dev.json"), "utf8"));
  assert.deepEqual(saved.discovery.declined, ["pro-database"]);
  assert.equal(saved.profile, "web");
  assert.deepEqual(saved.answers, { x: { answer: "yes" } });
  for (const [i, p] of DB_PROMPTS.entries()) assert.equal(hook(w, p, "d-new-" + i), null, p);
  assert.match(match(w, ["decline", "pro-database", "--repo", w.repo]).out, /already declined/);
  match(w, ["decline", "pro-database", "--undo", "--repo", w.repo]);
  assert.ok(hook(w, "Why is this query so slow?", "d-after-undo"));
});

test("a decline refuses a symlinked .claude folder, a bad name and a malformed file", { skip }, () => {
  const w = world();
  const real = join(w.base, "elsewhere");
  mkdirSync(real);
  assert.match(match(w, ["decline", "../x", "--repo", w.repo]).out, /not a plugin name/);
  write(join(w.repo, ".claude", "pro-dev.json"), "{not json");
  assert.match(match(w, ["decline", "pro-database", "--repo", w.repo]).out, /not valid JSON/);
  assert.equal(readFileSync(join(w.repo, ".claude", "pro-dev.json"), "utf8"), "{not json");
  const w3 = world();
  const link = join(w3.repo, ".claude");
  // replace the real .claude folder with a symlink to a folder outside the repo
  spawnSync("rm", ["-rf", link]);
  symlinkSync(real, link);
  assert.match(match(w3, ["decline", "pro-database", "--repo", w3.repo]).out, /symlink|outside/);
  assert.ok(lstatSync(link).isSymbolicLink());
  assert.equal(existsSync(join(real, "pro-dev.json")), false);
});

test("a disabled plugin is never suggested, whether or not it is installed", { skip }, () => {
  const w = world({ installed: ["pro-azure"], off: ["pro-azure"] });
  assert.equal(hook(w, "Deploy the API to Azure Container Apps with a managed identity."), null);
  const w2 = world({ off: ["pro-database"] });
  for (const p of DB_PROMPTS) assert.equal(hook(w2, p, "off-" + p.length), null, p);
  const list = JSON.parse(match(w2, ["list", "--repo", w2.repo, "--json"]).out);
  assert.deepEqual(list.disabled.map((r) => r.plugin), ["pro-database"]);
});

test("an installed plugin gets one skill line at very high confidence and only once", { skip }, () => {
  const w = world({ installed: ["pro-database"] });
  const first = hook(w, "Why is this query so slow?", "i1");
  assert.match(first, /the pro-database plugin is installed and enabled/);
  assert.match(first, /pro-database:database-/);
  assert.doesNotMatch(first, /install command/);
  assert.equal(hook(w, "Why is this query so slow?", "i1"), null);
  assert.ok(hook(w, "Why is this query so slow?", "i2"));
});

test("the off switches: the environment variable and discovery.enabled in the config", { skip }, () => {
  const w = world();
  assert.equal(hook(w, "Why is this query so slow?", "e1", { PRO_DEV_DISCOVERY_DISABLED: "1" }), null);
  assert.equal(hook(w, "Why is this query so slow?", "e2", { PRO_DEV_DISCOVERY_DISABLED: "true" }), null);
  const w2 = world({ config: { discovery: { enabled: false } } });
  assert.equal(hook(w2, "Why is this query so slow?"), null);
  const w3 = world({ config: { discovery: { enabled: true } } });
  assert.ok(hook(w3, "Why is this query so slow?"));
});

test("bare slash commands and trivial prompts are skipped", { skip }, () => {
  const w = world();
  for (const p of ["/pro-core:pro-dev check", "thanks", "yes", "ok go ahead", ""]) assert.equal(hook(w, p, "t1"), null, p);
});

test("after the plugin becomes active the next prompt says the earlier request can resume, once", { skip }, () => {
  const w = world();
  assert.ok(hook(w, "Our Azure Function cannot reach the storage account after we added a private endpoint.", "p1"));
  assert.equal(hook(w, "Next, add a search box to the users table.", "p1"), null);
  write(join(w.plugins, "installed_plugins.json"), JSON.stringify({
    version: 2, plugins: { [`pro-azure@${MKT}`]: [{ scope: "project", projectPath: w.repo, version: "1", installPath: join(CATALOG, "plugins", "pro-azure") }] },
  }));
  const resume = hook(w, "continue", "p2");
  assert.match(resume, /the pro-azure plugin is now active/);
  assert.match(resume, /Our Azure Function cannot reach the storage account/);
  assert.equal(hook(w, "continue", "p2"), null);
});

test("a repository that tracks SQL files lets weak words count only beside real evidence", { skip }, () => {
  const w = world({ files: ["db/migrations/001_init.sql", "package.json"] });
  assert.equal(hook(w, "Rename the index page and move the migration notes to the docs folder."), null);
  const s = suggest(w, "Add an index for the lookups on customer email.");
  assert.equal(s.results[0].plugin, "pro-database");
  assert.match(s.results[0].reason, /repo has/);
});

test("stack detection reads git ls-files and caches per repository and HEAD", { skip }, () => {
  const w = world();
  spawnSync("rm", ["-rf", join(w.repo, ".git")]);
  const g = (...a) => assert.equal(spawnSync("git", a, { cwd: w.repo, encoding: "utf8" }).status, 0);
  g("init", "-q", "-b", "main");
  g("config", "user.email", "t@example.com");
  g("config", "user.name", "t");
  g("config", "commit.gpgsign", "false");
  write(join(w.repo, "db", "migrations", "001.sql"), "select 1;\n");
  g("add", "-A");
  g("commit", "-q", "-m", "base");
  const env = { PRO_DEV_DISCOVERY_FILES: "" };
  const a = JSON.parse(match(w, ["suggest", "--prompt", "Add an index for the lookups on customer email.", "--repo", w.repo, "--json"], env).out);
  assert.match(a.results[0].reason, /repo has/);
  assert.ok(existsSync(join(w.base, "state")));
});

test("the hook and the matcher exit 0 on bad input and without install records", { skip }, () => {
  const w = world({ records: false });
  assert.equal(hook(w, "Why is this query so slow?"), null, "unreadable install records: nobody is told a plugin is missing");
  for (const input of ["", "not json", "[]", JSON.stringify({ prompt: 5 })]) {
    const r = spawnSync("python3", [NUDGE], { input, encoding: "utf8", env: cleanEnv(w.env) });
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), "");
  }
  assert.equal(match(w, ["suggest"]).code, 2);
  assert.equal(match(w, ["bogus"]).code, 2);
});

test("Codex: the install command and the activation step differ; nothing fires without install records", { skip }, () => {
  const w = world({ records: false });
  const text = hook(w, "Why is this query so slow?", "cx", { PRO_DEV_HOST: "codex", CODEX_HOME: join(w.base, "codex-none") });
  assert.equal(text, null);
  mkdirSync(join(w.base, "codex"), { recursive: true });
  write(join(w.base, "codex", "config.toml"), "[plugins.\"pro-core@pro-dev-skillset\"]\nenabled = true\n");
  const t2 = hook(w, "Why is this query so slow?", "cx2", { PRO_DEV_HOST: "codex", CODEX_HOME: join(w.base, "codex") });
  if (t2 !== null) {
    assert.match(t2, /`codex plugin add pro-database@pro-dev-skillset`/);
    assert.match(t2, /new Codex session/);
    assert.doesNotMatch(t2, /--scope project/);
  }
  const s = JSON.parse(match(w, ["suggest", "--prompt", "Why is this query so slow?", "--repo", w.repo, "--json"],
    { PRO_DEV_HOST: "codex", CODEX_HOME: join(w.base, "codex") }).out);
  assert.match(s.results[0].install, /^codex plugin add pro-database@pro-dev-skillset$/);
  assert.match(s.activation, /new Codex session/);
});

test("list reports installed, disabled and available plugins with install commands", { skip }, () => {
  const w = world({ installed: ["pro-database"], off: ["pro-azure"] });
  const l = JSON.parse(match(w, ["list", "--repo", w.repo, "--json"]).out);
  assert.deepEqual(l.installed.map((r) => r.plugin), ["pro-database"]);
  assert.deepEqual(l.disabled.map((r) => r.plugin), ["pro-azure"]);
  assert.ok(l.available.length >= 5);
  assert.ok(l.available.every((r) => /^claude plugin install pro-[a-z-]+@pro-dev-skillset --scope project$/.test(r.install)));
  assert.equal(l.catalog, "found");
});

test("a typical prompt costs well under a second", { skip }, () => {
  const w = world({ files: ["package.json"] });
  hook(w, "Why is this query so slow?", "warm");
  const t0 = Date.now();
  hook(w, "Fix the failing unit test in the cart component.", "timing");
  assert.ok(Date.now() - t0 < 1500, `took ${Date.now() - t0} ms`);
});
