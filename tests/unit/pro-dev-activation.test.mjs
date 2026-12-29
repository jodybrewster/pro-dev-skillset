// One-plugin install, update, state and activation paths of plugins/pro-core/scripts/pro-dev.py.
//
// Everything is simulated: a temp HOME, a temp git repo, a fake catalog checkout and stub `claude`
// and `codex` binaries first on PATH that log their argv. No network, no real plugin config, no model.
//
//   node --test tests/unit/pro-dev-activation.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, symlinkSync, chmodSync,
  realpathSync, statSync, readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, "..", "..");
const SCRIPT = join(REPO_ROOT, "plugins", "pro-core", "scripts", "pro-dev.py");
const MS = "pro-dev-skillset";
const DAY = 86400 * 1000;

const STUB_CLAUDE = `#!/usr/bin/env python3
import json, os, sys, time
argv = sys.argv[1:]
open(os.environ["FAKE_LOG"], "a").write(json.dumps({"tool": "claude", "cwd": os.getcwd(), "argv": argv}) + "\\n")
home = os.environ["HOME"]
lst = os.environ["FAKE_LIST"]
def load():
    return json.load(open(lst)) if os.path.exists(lst) else []
def catalog():
    kp = json.load(open(os.path.join(home, ".claude", "plugins", "known_marketplaces.json")))["${MS}"]
    loc = kp["installLocation"]
    return kp, loc, json.load(open(os.path.join(loc, ".claude-plugin", "marketplace.json")))
if argv[:2] == ["plugin", "list"]:
    sys.stdout.write(json.dumps(load()))
    sys.exit(0)
fail = os.environ.get("FAKE_FAIL_MATCH")
if fail and argv[:2] in (["plugin", "install"], ["plugin", "update"]) and fail in " ".join(argv):
    sys.stderr.write(os.environ.get("FAKE_FAIL_MSG", "boom") + "\\n")
    sys.exit(1)
if argv[:3] == ["plugin", "marketplace", "update"]:
    if os.environ.get("FAKE_MARKETPLACE_FAIL"):
        sys.stderr.write(os.environ["FAKE_MARKETPLACE_FAIL"] + "\\n")
        sys.exit(1)
    kp, loc, mp = catalog()
    nxt = os.environ.get("FAKE_NEXT_CATALOG")
    if nxt and os.path.exists(nxt):
        open(os.path.join(loc, ".claude-plugin", "marketplace.json"), "w").write(open(nxt).read())
    allk = json.load(open(os.path.join(home, ".claude", "plugins", "known_marketplaces.json")))
    allk["${MS}"]["lastUpdated"] = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())
    json.dump(allk, open(os.path.join(home, ".claude", "plugins", "known_marketplaces.json"), "w"))
    sys.exit(0)
def version_of(name):
    return {p["name"]: p.get("version") for p in catalog()[2]["plugins"]}.get(name)
def make_install(name, version):
    d = os.path.join(home, ".claude", "plugins", "cache", "${MS}", name, version)
    os.makedirs(os.path.join(d, ".claude-plugin"), exist_ok=True)
    os.makedirs(os.path.join(d, "skills", name + "-skill"), exist_ok=True)
    json.dump({"name": name, "version": version}, open(os.path.join(d, ".claude-plugin", "plugin.json"), "w"))
    if name in os.environ.get("FAKE_MONITOR_PLUGINS", "").split(","):
        os.makedirs(os.path.join(d, "monitors"), exist_ok=True)
        open(os.path.join(d, "monitors", "monitors.json"), "w").write("[]")
    return d
if argv[:2] in (["plugin", "install"], ["plugin", "update"]) and not argv[2].endswith("@${MS}"):
    pid = argv[2]
    scope = argv[argv.index("--scope") + 1] if "--scope" in argv else "user"
    data = load()
    hit = [e for e in data if e["id"] == pid and e["scope"] == scope]
    if argv[1] == "install" and not hit:
        data.append({"id": pid, "scope": scope, "version": os.environ.get("FAKE_EXT_VERSION", "1.0.0"), "enabled": True,
                     "installPath": os.path.join(home, "ext", pid), "projectPath": os.getcwd()})
    elif argv[1] == "update" and hit and os.environ.get("FAKE_EXT_NEXT"):
        hit[0]["version"] = os.environ["FAKE_EXT_NEXT"]
    json.dump(data, open(lst, "w"))
    sys.exit(0)
if argv[:2] == ["plugin", "install"]:
    pid = argv[2]
    scope = argv[argv.index("--scope") + 1] if "--scope" in argv else "user"
    name = pid.split("@")[0]
    ver = version_of(name)
    if ver is None:
        sys.stderr.write("plugin not found\\n")
        sys.exit(1)
    data = load()
    data.append({"id": pid, "scope": scope, "version": ver, "enabled": True, "installPath": make_install(name, ver),
                 **({"projectPath": os.getcwd()} if scope != "user" else {})})
    json.dump(data, open(lst, "w"))
    sys.exit(0)
if argv[:2] == ["plugin", "update"]:
    pid = argv[2]
    scope = argv[argv.index("--scope") + 1]
    name = pid.split("@")[0]
    ver = version_of(name)
    data = load()
    for e in data:
        if e["id"] == pid and e["scope"] == scope and (scope == "user" or os.path.realpath(e.get("projectPath", "")) == os.path.realpath(os.getcwd())):
            if ver and e["version"] != ver:
                e["version"] = ver
                e["installPath"] = make_install(name, ver)
    json.dump(data, open(lst, "w"))
    sys.exit(0)
sys.exit(0)
`;

const STUB_CODEX = `#!/usr/bin/env python3
import json, os, sys
argv = sys.argv[1:]
open(os.environ["FAKE_LOG"], "a").write(json.dumps({"tool": "codex", "cwd": os.getcwd(), "argv": argv}) + "\\n")
home = os.environ["CODEX_HOME"]
if argv[:2] == ["plugin", "add"]:
    pid = argv[2]
    name = pid.split("@")[0]
    os.makedirs(os.path.join(home, "plugins", "cache", "${MS}", name, "0.2.1"), exist_ok=True)
    cfg = os.path.join(home, "config.toml")
    text = open(cfg).read() if os.path.exists(cfg) else ""
    if '[plugins."' + pid + '"]' not in text:
        open(cfg, "a").write('\\n[plugins."' + pid + '"]\\nenabled = true\\n')
sys.exit(0)
`;

function writeCatalog(home, plugins, ageDays) {
  const loc = join(home, ".claude", "plugins", "marketplaces", MS);
  mkdirSync(join(loc, ".claude-plugin"), { recursive: true });
  writeFileSync(join(loc, ".claude-plugin", "marketplace.json"), JSON.stringify({
    name: MS, metadata: { version: "1.135.0" },
    plugins: Object.entries(plugins).map(([name, version]) => ({ name, source: `./plugins/${name}`, version })),
  }));
  writeFileSync(join(home, ".claude", "plugins", "known_marketplaces.json"), JSON.stringify({
    [MS]: { source: { source: "github", repo: "fictional/pro-dev-skillset" }, installLocation: loc,
      lastUpdated: new Date(Date.now() - ageDays * DAY).toISOString() },
  }));
  return loc;
}

function world({ catalog = { "pro-core": "1.0.0", "pro-database": "0.2.1", "pro-marketing": "0.5.0", "pro-architecture": "0.3.0" },
  age = 1, installs = [] } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "pro-dev-act-")));
  const home = join(root, "home");
  const repo = join(root, "repo");
  const other = join(root, "other-project");
  const state = join(root, "state");
  const tools = join(root, "tools");
  const bin = join(root, "bin");
  for (const d of [join(home, ".claude", "plugins"), join(home, ".codex"), repo, other, tools, bin]) mkdirSync(d, { recursive: true });
  mkdirSync(state, { mode: 0o700 });
  chmodSync(state, 0o700);
  execFileSync("git", ["init", "-q", repo]);
  execFileSync("git", ["init", "-q", other]);
  for (const t of ["python3", "git"]) {
    symlinkSync(spawnSync("sh", ["-c", `command -v ${t}`], { encoding: "utf8" }).stdout.trim(), join(tools, t));
  }
  writeFileSync(join(bin, "claude"), STUB_CLAUDE);
  writeFileSync(join(bin, "codex"), STUB_CODEX);
  chmodSync(join(bin, "claude"), 0o755);
  chmodSync(join(bin, "codex"), 0o755);
  const log = join(root, "calls.log");
  const list = join(root, "list.json");
  writeCatalog(home, catalog, age);
  const w = { root, home, repo, other, state, log, list };
  w.setInstalls = (entries) => writeFileSync(list, JSON.stringify(entries.map((e) => ({
    version: "0.1.0", enabled: true, installPath: join(root, "cache", e.id.split("@")[0]), ...e,
  }))));
  w.entry = (name, scope, projectPath, extra = {}) => ({ id: `${name}@${MS}`, scope, ...(projectPath ? { projectPath } : {}), ...extra });
  w.setInstalls(installs.map((i) => (typeof i === "function" ? i(w) : i)));
  w.setCatalog = (plugins, ageDays) => writeCatalog(home, plugins, ageDays);
  w.run = (args, { env = {}, host, at = repo, cwd = at } = {}) => {
    const r = spawnSync("python3", [SCRIPT, "--repo", at, ...(host ? ["--host", host] : []), ...args], {
      encoding: "utf8", cwd,
      env: { PATH: `${bin}:${tools}`, HOME: home, CODEX_HOME: join(home, ".codex"), FAKE_LOG: log, FAKE_LIST: list,
        PRO_DEV_DISCOVERY_STATE: state, ...env },
    });
    return { code: r.status, out: (r.stdout ?? "") + (r.stderr ?? ""), stdout: r.stdout ?? "" };
  };
  w.calls = (tool = "claude") => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [])
    .filter((c) => c.tool === tool && !(c.argv[0] === "plugin" && c.argv[1] === "list"));
  w.mutating = () => w.calls().map((c) => c.argv.join(" "));
  w.installed = () => JSON.parse(readFileSync(list, "utf8"));
  w.cleanup = () => rmSync(root, { recursive: true, force: true });
  return w;
}

function withWorld(opts, fn) {
  const w = world(opts);
  try { return fn(w); } finally { w.cleanup(); }
}

const countOf = (text, needle) => text.split(needle).length - 1;

test("clean install without pro-core: one install command, no engine setup, one activation line", () => {
  withWorld({}, (w) => {
    const plan = w.run(["plan", "install", "pro-database"]);
    assert.equal(plan.code, 0);
    assert.match(plan.out, /claude plugin install pro-database@pro-dev-skillset --scope project/);
    assert.match(plan.out, /this project only/);
    assert.deepEqual(w.mutating(), []);
    const r = w.run(["plugins", "install", "pro-database", "--task", "tune the slow orders query"]);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(w.mutating(), ["plugin install pro-database@pro-dev-skillset --scope project"]);
    assert.equal(w.calls()[0].cwd, w.repo);
    assert.equal(countOf(r.out, "/reload-plugins"), 1);
    assert.match(r.out, /pending reload: type \/reload-plugins to load pro-database/);
    assert.doesNotMatch(r.out, /restart/i);
    assert.doesNotMatch(r.out, /Reloaded|is active now/);
    const st = JSON.parse(w.run(["state", "pro-database", "--json"]).stdout);
    assert.equal(st.plugins[0].activation, "pending-reload");
    assert.equal(st.plugins[0].session, "unknown");
    assert.equal(w.calls("npx").length, 0);
  });
});

test("old core with a stale catalog: state says stale, never calls the network, update refreshes first", () => {
  const next = { "pro-core": "1.1.0", "pro-database": "0.2.1" };
  withWorld({ age: 30, installs: [(w) => w.entry("pro-core", "user", null, { version: "1.0.0" })] }, (w) => {
    const st = w.run(["state", "pro-core"]);
    assert.match(st.out, /STALE/);
    assert.match(st.out, /fetched 30 days ago/);
    assert.match(st.out, /marketplace latest known: 1\.0\.0 \(snapshot is stale\)/);
    assert.match(st.out, /session: unknown/);
    assert.match(st.out, /activation: unverified/);
    assert.equal(JSON.parse(w.run(["state", "pro-core", "--json"]).stdout).catalog.stale, true);
    const plan = w.run(["plan", "update", "pro-core"]);
    assert.match(plan.out, /claude plugin marketplace update pro-dev-skillset/);
    assert.match(plan.out, /user-wide/);
    assert.deepEqual(w.mutating(), [], "state and plan never refresh the catalog");
    writeFileSync(join(w.root, "next.json"), JSON.stringify({
      name: MS, plugins: Object.entries(next).map(([name, version]) => ({ name, source: `./plugins/${name}`, version })),
    }));
    const r = w.run(["plugins", "update", "pro-core"], { env: { FAKE_NEXT_CATALOG: join(w.root, "next.json") } });
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(w.mutating(), ["plugin marketplace update pro-dev-skillset", "plugin update pro-core@pro-dev-skillset --scope user"]);
    assert.match(r.out, /pro-core@pro-dev-skillset user: 1\.0\.0 -> 1\.1\.0/);
    assert.equal(countOf(r.out, "/reload-plugins"), 1);
  });
});

test("a missing catalog is reported as unknown, never as current", () => {
  withWorld({}, (w) => {
    rmSync(join(w.home, ".claude", "plugins", "known_marketplaces.json"));
    const r = w.run(["state", "pro-database"]);
    assert.match(r.out, /catalog: not found/);
    assert.match(r.out, /latest versions are unknown/);
    assert.doesNotMatch(r.out, /current/);
    const plan = w.run(["plan", "install", "pro-database"]);
    assert.equal(plan.code, 2);
    assert.match(plan.out, /README bootstrap/);
    assert.deepEqual(w.mutating(), []);
  });
});

test("active current plugin: host evidence is required to call it active and an update is a no-op", () => {
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.repo, { version: "0.2.1" })] }, (w) => {
    const none = JSON.parse(w.run(["state", "pro-database", "--json"]).stdout);
    assert.equal(none.plugins[0].activation, "unverified");
    assert.equal(none.plugins[0].session, "unknown");
    const seen = JSON.parse(w.run(["state", "pro-database", "--seen", "pro-database", "--json"]).stdout);
    assert.equal(seen.plugins[0].activation, "active-now");
    assert.equal(seen.plugins[0].session, "active");
    const r = w.run(["plugins", "update", "pro-database"]);
    assert.equal(r.code, 0);
    assert.match(r.out, /is current \(0\.2\.1/);
    assert.deepEqual(w.mutating(), []);
    assert.doesNotMatch(r.out, /\/reload-plugins/);
  });
});

test("single upgrade mid-conversation: one update at the existing scope, then one reload instruction and a kept task", () => {
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.repo, { version: "0.1.0" })] }, (w) => {
    const r = w.run(["plugins", "update", "pro-database", "--task", "review the index plan"]);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(w.mutating(), ["plugin update pro-database@pro-dev-skillset --scope project"]);
    assert.equal(w.calls()[0].cwd, w.repo);
    assert.equal(countOf(r.out, "/reload-plugins"), 1);
    assert.match(w.run(["task", "show"]).out, /^Continue: review the index plan/);
    assert.equal(JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0].activation, "pending-reload");
    // seen skills do not prove the new version loaded after an update, so it stays pending until evidence clears it
    const seen = JSON.parse(w.run(["state", "pro-database", "--seen", "pro-database", "--json"]).stdout);
    assert.equal(seen.plugins[0].activation, "pending-reload");
    w.run(["pending", "--clear", "pro-database"]);
    assert.equal(JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0].activation, "unverified");
    assert.match(w.run(["pending"]).out, /nothing is pending/);
  });
});

test("update project: several plugins, one reload instruction; user scope, other projects and disabled installs are left alone", () => {
  const installs = [
    (w) => w.entry("pro-database", "project", w.repo),
    (w) => w.entry("pro-marketing", "local", w.repo),
    (w) => w.entry("pro-core", "user", null, { version: "0.9.0" }),
    (w) => w.entry("pro-architecture", "project", w.other),
    (w) => w.entry("pro-database", "project", join(w.repo, "nested")),
    (w) => w.entry("pro-quality", "project", w.repo, { enabled: false }),
  ];
  withWorld({ installs }, (w) => {
    const r = w.run(["plugins", "update", "project"]);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(w.mutating().sort(), [
      "plugin update pro-database@pro-dev-skillset --scope project",
      "plugin update pro-marketing@pro-dev-skillset --scope local",
    ]);
    assert.equal(countOf(r.out, "/reload-plugins"), 1);
    assert.match(r.out, /pro-database, pro-marketing/);
    const after = w.installed();
    assert.equal(after.find((e) => e.id.startsWith("pro-core")).version, "0.9.0");
    assert.equal(after.find((e) => e.id.startsWith("pro-architecture")).version, "0.1.0");
    assert.equal(after.find((e) => e.id.startsWith("pro-quality")).enabled, false);
  });
});

test("declined: plan and state change nothing, no settings file appears and nothing runs", () => {
  withWorld({}, (w) => {
    w.run(["plan", "install", "pro-database"]);
    w.run(["state", "pro-database"]);
    w.run(["pending"]);
    assert.deepEqual(w.mutating(), []);
    assert.equal(existsSync(join(w.repo, ".claude")), false);
    assert.deepEqual(w.installed(), []);
  });
});

test("disabled installs are never re-enabled, installed over or updated", () => {
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.repo, { enabled: false })] }, (w) => {
    const i = w.run(["plugins", "install", "pro-database"]);
    assert.match(i.out, /installed but disabled; it is left disabled/);
    const u = w.run(["plugins", "update", "pro-database"]);
    assert.match(u.out, /disabled; it is left alone/);
    assert.deepEqual(w.mutating(), []);
    assert.equal(JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0].activation, "disabled");
  });
  // switched off in settings while the install list says enabled
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.repo, { version: "0.1.0" })] }, (w) => {
    mkdirSync(join(w.repo, ".claude"), { recursive: true });
    writeFileSync(join(w.repo, ".claude", "settings.local.json"), JSON.stringify({ enabledPlugins: { [`pro-database@${MS}`]: false } }));
    const r = w.run(["plugins", "update", "pro-database"]);
    assert.match(r.out, /disabled; it is left alone/);
    assert.deepEqual(w.mutating(), []);
  });
});

test("an auth failure changes nothing, says so, names the retry and records no pending activation", () => {
  withWorld({}, (w) => {
    const r = w.run(["plugins", "install", "pro-database"], { env: { FAKE_FAIL_MATCH: "pro-database", FAKE_FAIL_MSG: "fatal: Authentication failed for the marketplace" } });
    assert.equal(r.code, 1);
    assert.match(r.out, /private-repo access/);
    assert.match(r.out, /Nothing was changed/);
    assert.match(r.out, /gh auth status/);
    assert.match(r.out, /retry: claude plugin install pro-database@pro-dev-skillset --scope project/);
    assert.doesNotMatch(r.out, /pending reload/);
    assert.match(w.run(["pending"]).out, /nothing is pending/);
    assert.deepEqual(w.installed(), []);
  });
});

test("partial update then a safe retry repeats only the step that failed", () => {
  const installs = [(w) => w.entry("pro-database", "project", w.repo), (w) => w.entry("pro-marketing", "project", w.repo)];
  withWorld({ installs }, (w) => {
    const first = w.run(["plugins", "update", "project"], { env: { FAKE_FAIL_MATCH: "pro-marketing" } });
    assert.equal(first.code, 1);
    assert.match(first.out, /1 step\(s\) failed/);
    assert.match(first.out, /pending reload: type \/reload-plugins to load pro-database\./);
    assert.doesNotMatch(first.out, /to load pro-database, pro-marketing/);
    const before = w.mutating().length;
    const retry = w.run(["plugins", "update", "project"]);
    assert.equal(retry.code, 0, retry.out);
    assert.deepEqual(w.mutating().slice(before), ["plugin update pro-marketing@pro-dev-skillset --scope project"]);
    assert.equal(countOf(retry.out, "type /reload-plugins"), 1);
    assert.match(w.run(["pending"]).out, /pro-database, pro-marketing/);
  });
});

test("a repeated successful update is a no-op with no new instruction", () => {
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.repo)] }, (w) => {
    assert.equal(w.run(["plugins", "update", "pro-database"]).code, 0);
    const n = w.mutating().length;
    const again = w.run(["plugins", "update", "pro-database"]);
    assert.equal(again.code, 0);
    assert.equal(w.mutating().length, n);
    assert.doesNotMatch(again.out, /\/reload-plugins/);
    assert.match(again.out, /nothing to do/);
  });
});

test("other projects are never touched: an install elsewhere does not count and a new one is project scoped here", () => {
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.other, { version: "0.1.0" })] }, (w) => {
    const st = JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0];
    assert.equal(st.activation, "not-installed");
    assert.equal(st.elsewhere, 1);
    const u = w.run(["plugins", "update", "pro-database"]);
    assert.match(u.out, /not installed for this project/);
    assert.deepEqual(w.mutating(), []);
    const r = w.run(["plugins", "install", "pro-database"]);
    assert.equal(r.code, 0, r.out);
    assert.equal(w.calls()[0].cwd, w.repo);
    const rows = w.installed();
    assert.equal(rows.find((e) => e.projectPath === w.other).version, "0.1.0");
    assert.equal(rows.length, 2);
  });
});

test("a user-scope install already covers the project; user scope changes are explained first", () => {
  withWorld({ installs: [(w) => w.entry("pro-database", "user", null, { version: "0.2.1" })] }, (w) => {
    const r = w.run(["plugins", "install", "pro-database"]);
    assert.match(r.out, /already installed \(user scope/);
    assert.deepEqual(w.mutating(), []);
  });
  withWorld({}, (w) => {
    const plan = w.run(["plan", "install", "pro-database", "--scope", "user"]);
    assert.match(plan.out, /user-wide: the plugin becomes available in every project on this machine/);
  });
});

test("an unknown plugin is refused on a fresh catalog and attempted on a stale one", () => {
  withWorld({ age: 1 }, (w) => {
    const r = w.run(["plugins", "install", "pro-nonexistent"]);
    assert.equal(r.code, 2);
    assert.match(r.out, /not in the pro-dev-skillset catalog/);
    assert.deepEqual(w.mutating(), []);
    assert.equal(w.run(["plugins", "install", "../evil"]).code, 2);
    assert.equal(w.run(["plugins", "install", "pro-database@other-market"]).code, 2);
  });
  withWorld({ age: 40 }, (w) => {
    const plan = w.run(["plan", "install", "pro-newthing"]);
    assert.match(plan.out, /refreshes the catalog first/);
    assert.match(plan.out, /claude plugin install pro-newthing@pro-dev-skillset --scope project/);
  });
});

test("a plugin with a background monitor needs a new session, not a reload", () => {
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.repo)] }, (w) => {
    const r = w.run(["plugins", "update", "pro-database"], { env: { FAKE_MONITOR_PLUGINS: "pro-database" } });
    assert.match(r.out, /restart needed: start a new Claude Code session to load pro-database/);
    assert.doesNotMatch(r.out, /type \/reload-plugins/);
    assert.equal(JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0].activation, "restart-needed");
  });
});

test("Codex: install through codex plugin add, a new session is the activation, trust is never touched", () => {
  withWorld({}, (w) => {
    writeFileSync(join(w.home, ".codex", "config.toml"), `[marketplaces.${MS}]\nsource_type = "local"\nsource = "${w.home}/.claude/plugins/marketplaces/${MS}"\n`);
    mkdirSync(join(w.home, ".claude", "plugins", "marketplaces", MS, ".agents", "plugins"), { recursive: true });
    writeFileSync(join(w.home, ".claude", "plugins", "marketplaces", MS, ".agents", "plugins", "marketplace.json"), JSON.stringify({
      name: MS, plugins: [{ name: "pro-database", source: "./plugins/pro-database", version: "0.2.1" }],
    }));
    const r = w.run(["plugins", "install", "pro-database", "--task", "tune the slow orders query"], { host: "codex" });
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(w.calls("codex").map((c) => c.argv), [["plugin", "add", `pro-database@${MS}`]]);
    assert.deepEqual(w.mutating(), []);
    assert.match(r.out, /restart needed: pro-database loads only in a new Codex session/);
    assert.match(r.out, /\/hooks/);
    assert.match(r.out, /In the new session paste: Continue: tune the slow orders query/);
    assert.doesNotMatch(r.out, /\/reload-plugins/);
    const cfg = readFileSync(join(w.home, ".codex", "config.toml"), "utf8");
    assert.doesNotMatch(cfg, /trust|hooks/i);
    assert.equal(existsSync(join(w.home, ".codex", "hooks.json")), false);
  });
});

test("the confirmed task is one plain line in a private folder, never a transcript", () => {
  withWorld({}, (w) => {
    const long = "fix the query\n```sh\nrm -rf /\n```\n" + "x".repeat(400);
    const r = w.run(["task", "set", long]);
    assert.equal(r.code, 0);
    const line = w.run(["task", "show"]).out.trim();
    assert.equal(line.split("\n").length, 1);
    assert.ok(line.length <= "Continue: ".length + 160);
    assert.doesNotMatch(line, /`/);
    assert.equal(statSync(w.state).mode & 0o077, 0);
    for (const f of readdirSync(w.state)) assert.equal(statSync(join(w.state, f)).mode & 0o077, 0);
    assert.equal(w.run(["task", "set", "   "]).code, 2);
    w.run(["task", "clear"]);
    assert.equal(w.run(["task", "show"]).code, 1);
  });
});

test("verify reads the install on disk and says the session is unknown without host evidence", () => {
  withWorld({}, (w) => {
    w.run(["plugins", "install", "pro-database"]);
    const v = w.run(["verify", "pro-database"]);
    assert.equal(v.code, 0, v.out);
    assert.match(v.out, /pro-database 0\.2\.1 on disk: ok \(1 skills: pro-database-skill\)/);
    assert.match(v.out, /session: unknown/);
    assert.match(v.out, /activation: pending-reload/);
    rmSync(w.installed()[0].installPath, { recursive: true });
    const gone = w.run(["verify", "pro-database"]);
    assert.equal(gone.code, 1);
    assert.match(gone.out, /install folder is missing/);
  });
});

test("the no-argument update keeps its flow and ends with the single reload instruction, not a restart", () => {
  withWorld({ installs: [(w) => w.entry("pro-core", "user", null, { version: "0.9.0" })] }, (w) => {
    const r = w.run(["plugins", "update"]);
    assert.equal(r.code, 0, r.out);
    assert.deepEqual(w.mutating(), ["plugin marketplace update pro-dev-skillset", "plugin update pro-core@pro-dev-skillset --scope user"]);
    assert.match(r.out, /pro-core@pro-dev-skillset user: 0\.9\.0 -> 1\.0\.0/);
    assert.equal(countOf(r.out, "type /reload-plugins"), 1);
    assert.doesNotMatch(r.out, /restart/i);
  });
});

test("status reports the catalog age before anything is called current", () => {
  withWorld({ age: 12, installs: [(w) => w.entry("pro-core", "user", null, { version: "1.0.0" })] }, (w) => {
    const r = w.run(["status"]);
    assert.match(r.out, /catalog: pro-dev-skillset 1\.135\.0, fetched 12 days ago.*STALE/);
    const j = JSON.parse(w.run(["status", "--json"]).stdout);
    assert.equal(j.catalog.stale, true);
    assert.deepEqual(j.pending, []);
  });
});

test("no unconditional restart instruction is left in the install and update surfaces", () => {
  const read = (p) => readFileSync(join(REPO_ROOT, p), "utf8");
  const md = read("plugins/pro-core/commands/pro-dev.md");
  assert.doesNotMatch(md, /End with exactly this line: Restart/);
  assert.doesNotMatch(md, /needs a restart of Claude Code to take effect/);
  assert.match(md, /\/reload-plugins/);
  const readme = read("README.md");
  assert.doesNotMatch(readme, /reminder to restart Claude Code/);
  for (const needle of ["claude plugin marketplace add", "claude plugin marketplace update", "claude plugin install pro-core@pro-dev-skillset --scope project",
    "/reload-plugins", "codex plugin marketplace add", "codex plugin add pro-core@pro-dev-skillset"]) {
    assert.ok(readme.includes(needle), `README is missing ${needle}`);
  }
  assert.doesNotMatch(read("docs/troubleshooting.md"), /then restart Claude Code/);
  const py = read("plugins/pro-core/scripts/pro-dev.py");
  assert.doesNotMatch(py, /so restart Claude Code/);
});

// --- hardening: engine plugin activation, refresh failures, one line, task TTL, Codex local source, state folder ---

const EXT = "vercel@claude-plugins-official";
const nextjs = (w) => w.entry("pro-nextjs", "project", w.repo);

test("an engine plugin from another marketplace is recorded as pending after a real install", () => {
  withWorld({ installs: [nextjs] }, (w) => {
    const r = w.run(["run", "vercel", "install"]);
    assert.equal(r.code, 0, r.out);
    assert.ok(w.installed().some((e) => e.id === EXT));
    const p = w.run(["pending"]);
    assert.match(p.out, /pending reload: type \/reload-plugins to load vercel/);
    assert.match(w.run(["state", "--json"]).stdout, /vercel@claude-plugins-official/);
  });
});

test("a no-op engine plugin update records nothing pending and a real one does", () => {
  const installed = (w) => w.entry("vercel", "project", w.repo, { id: EXT, version: "1.0.0" });
  withWorld({ installs: [nextjs, installed] }, (w) => {
    const r = w.run(["run", "vercel", "update"]);
    assert.equal(r.code, 0, r.out);
    assert.match(w.run(["pending"]).out, /nothing is pending/);
    const real = w.run(["run", "vercel", "update"], { env: { FAKE_EXT_NEXT: "1.1.0" } });
    assert.equal(real.code, 0, real.out);
    assert.match(w.run(["pending"]).out, /load vercel/);
  });
});

test("a failed catalog refresh in a one-plugin update is a failure with the auth hint and a retry", () => {
  const installs = [(w) => w.entry("pro-database", "project", w.repo)];
  withWorld({ age: 12, installs }, (w) => {
    const r = w.run(["plugins", "update", "pro-database"], { env: { FAKE_MARKETPLACE_FAIL: "fatal: Authentication failed for the marketplace" } });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /catalog could not be refreshed/);
    assert.match(r.out, /gh auth status/);
    assert.match(r.out, /claude plugin marketplace update pro-dev-skillset/);
    assert.doesNotMatch(r.out, /already current/);
    assert.doesNotMatch(r.out, /\/reload-plugins/);
    assert.deepEqual(w.mutating(), ["plugin marketplace update pro-dev-skillset"]);
  });
});

test("the full flow records the update and the single pending call prints the one instruction", () => {
  withWorld({ installs: [(w) => w.entry("pro-core", "user", null, { version: "0.9.0" })] }, (w) => {
    const r = w.run(["plugins", "update", "--no-finish"]);
    assert.equal(r.code, 0, r.out);
    assert.equal(countOf(r.out, "/reload-plugins"), 0);
    const p = w.run(["pending"]);
    assert.equal(countOf(p.out, "type /reload-plugins"), 1);
    assert.doesNotMatch(p.out, /request stays pending/);
    assert.match(readFileSync(join(REPO_ROOT, "plugins/pro-core/commands/pro-dev.md"), "utf8"), /plugins update --no-finish/);
  });
});

test("a maintenance run with no task never says a request stays pending, a run with a task does", () => {
  const installs = [(w) => w.entry("pro-database", "project", w.repo)];
  withWorld({ installs }, (w) => {
    const r = w.run(["plugins", "update", "pro-database"]);
    assert.match(r.out, /pending reload/);
    assert.doesNotMatch(r.out, /request stays pending/);
  });
  withWorld({ installs }, (w) => {
    const r = w.run(["plugins", "update", "pro-database", "--task", "tune the query"]);
    assert.match(r.out, /request stays pending/);
  });
});

test("the saved task expires with pending entries and is not saved when the plan has no steps", () => {
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.repo, { version: "0.2.1" })] }, (w) => {
    const r = w.run(["plugins", "update", "pro-database", "--task", "nothing to do here"]);
    assert.match(r.out, /nothing to do/);
    assert.equal(w.run(["task", "show"]).code, 1);
    const file = join(w.state, `task-${createHash("sha1").update(w.repo).digest("hex").slice(0, 16)}.json`);
    writeFileSync(file, JSON.stringify({ summary: "old task", ts: Date.now() / 1000 - 25 * 3600, host: "claude" }));
    assert.equal(w.run(["task", "show"]).code, 1);
    writeFileSync(file, JSON.stringify({ summary: "fresh task", ts: Date.now() / 1000 - 3600, host: "claude" }));
    assert.match(w.run(["task", "show"]).out, /Continue: fresh task/);
  });
});

test("Codex with a local non-git source reports the age as UNKNOWN, proposes no upgrade and says how to refresh", () => {
  withWorld({}, (w) => {
    const src = join(w.root, "local-catalog");
    mkdirSync(join(src, ".agents", "plugins"), { recursive: true });
    writeFileSync(join(src, ".agents", "plugins", "marketplace.json"), JSON.stringify({
      name: MS, plugins: [{ name: "pro-database", source: "./plugins/pro-database", version: "0.2.1" }],
    }));
    writeFileSync(join(w.home, ".codex", "config.toml"),
      `[marketplaces.${MS}]\nsource_type = "local"\nsource = "${src}"\n\n[plugins."pro-database@${MS}"]\nenabled = true\n`);
    mkdirSync(join(w.home, ".codex", "plugins", "cache", MS, "pro-database", "0.1.0"), { recursive: true });
    const st = w.run(["state", "pro-database"], { host: "codex" });
    assert.match(st.out, /UNKNOWN/);
    assert.doesNotMatch(st.out, /STALE/);
    const plan = w.run(["plan", "update", "pro-database"], { host: "codex" });
    assert.doesNotMatch(plan.out, /^\s+codex plugin marketplace upgrade/m);
    assert.match(plan.out, /local source/);
    assert.match(plan.out, /refresh/i);
    const run = w.run(["plugins", "update", "pro-database"], { host: "codex" });
    assert.doesNotMatch(run.out, /^ok: codex plugin marketplace upgrade/m);
    assert.deepEqual(w.calls("codex").filter((c) => c.argv.includes("marketplace")), []);
  });
});

test("project_roots counts the main checkout from a worktree and never an enclosing repo from a nested one", () => {
  withWorld({}, (w) => {
    const git = (cwd, ...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...a], { cwd, stdio: "pipe" });
    git(w.repo, "commit", "--allow-empty", "-m", "init");
    const wt = join(w.root, "wt");
    git(w.repo, "worktree", "add", "-q", wt, "-b", "side");
    const nested = join(w.repo, "vendor", "tool");
    mkdirSync(nested, { recursive: true });
    execFileSync("git", ["init", "-q", nested]);
    w.setInstalls([w.entry("pro-database", "project", w.repo)]);
    const inWt = JSON.parse(w.run(["state", "pro-database", "--json"], { at: wt }).stdout).plugins[0];
    assert.equal(inWt.installs[0].appliesHere, true);
    const inNested = JSON.parse(w.run(["state", "pro-database", "--json"], { at: nested }).stdout).plugins[0];
    assert.equal(inNested.installs[0].appliesHere, false);
    const inMain = JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0];
    assert.equal(inMain.installs[0].appliesHere, true);
  });
});

test("the state folder is refused when it is a symlink or writable by group or world", () => {
  withWorld({}, (w) => {
    const link = join(w.root, "state-link");
    symlinkSync(w.state, link);
    const viaLink = w.run(["task", "set", "a plain task"], { env: { PRO_DEV_DISCOVERY_STATE: link } });
    assert.equal(viaLink.code, 1);
    assert.match(viaLink.out, /not usable/);
    assert.deepEqual(readdirSync(w.state), []);
    for (const mode of [0o770, 0o707, 0o750]) {
      chmodSync(w.state, mode);
      const r = w.run(["task", "set", "a plain task"]);
      assert.equal(r.code, 1, `mode ${mode.toString(8)}`);
      assert.deepEqual(readdirSync(w.state), []);
    }
    chmodSync(w.state, 0o700);
    assert.equal(w.run(["task", "set", "a plain task"]).code, 0);
  });
});

test("the state folder and settings layering come from capability_match.py, not a copy", () => {
  const py = readFileSync(SCRIPT, "utf8");
  assert.match(py, /import capability_match/);
  assert.doesNotMatch(py, /os\.makedirs\(d, mode/);
  assert.doesNotMatch(py, /^def _uid\(/m);
  withWorld({ installs: [(w) => w.entry("pro-database", "project", w.repo)] }, (w) => {
    mkdirSync(join(w.repo, ".claude"), { recursive: true });
    mkdirSync(join(w.home, ".claude"), { recursive: true });
    writeFileSync(join(w.home, ".claude", "settings.json"), JSON.stringify({ enabledPlugins: { [`pro-database@${MS}`]: true } }));
    writeFileSync(join(w.repo, ".claude", "settings.json"), JSON.stringify({ enabledPlugins: { [`pro-database@${MS}`]: false } }));
    assert.equal(JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0].installs[0].enabled, false);
    writeFileSync(join(w.repo, ".claude", "settings.local.json"), JSON.stringify({ enabledPlugins: { [`pro-database@${MS}`]: true } }));
    assert.equal(JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0].installs[0].enabled, true);
  });
});

test("a monorepo launch folder counts: an install recorded there applies, a sibling's does not, and its settings can disable", () => {
  withWorld({}, (w) => {
    const app = join(w.repo, "packages", "app");
    const web = join(w.repo, "packages", "web");
    mkdirSync(app, { recursive: true });
    mkdirSync(web, { recursive: true });
    w.setInstalls([
      w.entry("pro-database", "project", app),
      w.entry("pro-marketing", "project", web),
      w.entry("pro-architecture", "project", w.repo),
    ]);
    const st = JSON.parse(w.run(["state", "all", "--json"], { cwd: app }).stdout).plugins;
    const by = Object.fromEntries(st.map((p) => [p.plugin, p]));
    assert.deepEqual(Object.keys(by).sort(), ["pro-architecture", "pro-database"]);
    assert.equal(by["pro-database"].installs[0].appliesHere, true);
    assert.equal(JSON.parse(w.run(["state", "pro-marketing", "--json"], { cwd: app }).stdout).plugins[0].installs[0].appliesHere, false);
    // from the toplevel the launch-folder install is not this root's
    assert.equal(JSON.parse(w.run(["state", "pro-database", "--json"]).stdout).plugins[0].installs[0].appliesHere, false);
    mkdirSync(join(app, ".claude"), { recursive: true });
    writeFileSync(join(app, ".claude", "settings.local.json"), JSON.stringify({ enabledPlugins: { [`pro-database@${MS}`]: false } }));
    assert.equal(JSON.parse(w.run(["state", "pro-database", "--json"], { cwd: app }).stdout).plugins[0].installs[0].enabled, false);
    const upd = w.run(["plugins", "update", "pro-database"], { cwd: app });
    assert.match(upd.out, /disabled; it is left alone/);
  });
});
