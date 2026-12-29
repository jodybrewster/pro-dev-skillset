#!/usr/bin/env node
// Keyless eval for continuous capability discovery (docs/capability-discovery.md).
// Scores plugins/pro-core/scripts/capability-nudge.py against two case files, offline, with no model
// and no network, over a fake marketplace built from the specialist.json and discovery.json files on disk.
//
//   node tests/discovery-eval.mjs                                 # report only
//   node tests/discovery-eval.mjs --min-precision 0.9 --min-recall 0.7 --max-fpr 0.05
//   node tests/discovery-eval.mjs --min-precision=0.9             # --flag=value works too
//   node tests/discovery-eval.mjs --verbose                       # list every miss
//   node tests/discovery-eval.mjs --holdout                       # the blind set the blocks were never tuned on
//   node tests/discovery-eval.mjs --frozen                        # the frozen copy of that set (a fixed benchmark)
// A gate flag with a missing or non-numeric value exits 2. A conversation turn that differs from its
// expectation fails the run whether or not a gate is set. PRO_DEV_DISCOVERY_* variables of the caller are
// not passed on, so a developer's own settings cannot change the result.
//
// tests/cases/discovery.jsonl: one prompt per line, { prompt, expect: plugin | null, kind }.
//   A prompt runs through the real hook with nothing installed and a fresh session, so a hit is the
//   plugin the install note names. Precision is hits that name the expected plugin over every note;
//   recall is those hits over every prompt that expects a plugin; the false-positive rate is the share
//   of expect-null prompts (near-miss and general) that got any note.
// tests/cases/discovery-conversations.jsonl: a session of turns, { prompt, expect, resume?, events? }.
//   expect is null (no note), a plugin (an install note) or "installed:<plugin>" (the one-line note
//   for a plugin that was active when the session started). resume names the plugin whose "now active"
//   line the turn must carry; wait names the plugin whose "installed, active after a reload or in a new
//   session" line the turn must carry.
//   events run before the turn: install, decline (the project file), dismiss (a personal "not now", private
//   state), disable, enable, newSession. env sets PRO_DEV_DISCOVERY_* variables for that one turn.

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPTS = join(ROOT, "plugins", "pro-core", "scripts");

const argv = process.argv.slice(2);
const usage = (msg) => { console.error(`discovery-eval: ${msg}\nusage: node tests/discovery-eval.mjs [--verbose] [--holdout | --frozen] [--min-precision N] [--min-recall N] [--max-fpr N]`); process.exit(2); };
const GATES = { "--min-precision": "precision", "--min-recall": "recall", "--max-fpr": "fpr" };
const gates = { precision: null, recall: null, fpr: null };
let verbose = false;
let holdout = false;
let frozen = false;
for (let i = 0; i < argv.length; i++) {
  const [name, inline] = argv[i].startsWith("--") && argv[i].includes("=") ? [argv[i].slice(0, argv[i].indexOf("=")), argv[i].slice(argv[i].indexOf("=") + 1)] : [argv[i], undefined];
  if (name === "--verbose" && inline === undefined) { verbose = true; continue; }
  if (name === "--holdout" && inline === undefined) { holdout = true; continue; }
  if (name === "--frozen" && inline === undefined) { frozen = true; continue; }
  if (!(name in GATES)) usage(`unknown argument ${argv[i]}`);
  const raw = inline !== undefined ? inline : argv[++i];
  if (raw === undefined || raw.trim() === "" || raw.startsWith("--") || !Number.isFinite(Number(raw))) usage(`${name} needs a number, got ${raw === undefined ? "nothing" : JSON.stringify(raw)}`);
  gates[GATES[name]] = Number(raw);
}

const jsonl = (p) => readFileSync(p, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
// --holdout scores the blind set, written without seeing the discovery metadata. It is
// reported, never gated and never used for tuning, so it stays an honest estimate.
// --frozen scores the copy of the first blind set that was frozen before the matcher was reworked, so a
// number from before and after a change compares like with like. Neither is ever used for tuning.
if (holdout && frozen) usage("--holdout and --frozen are separate sets");
const blind = holdout || frozen;
const singles = jsonl(join(ROOT, "tests", "cases", frozen ? "discovery-holdout-frozen.jsonl" : holdout ? "discovery-holdout.jsonl" : "discovery.jsonl"));
const convs = blind ? [] : jsonl(join(ROOT, "tests", "cases", "discovery-conversations.jsonl"));
if (blind && Object.values(gates).some((g) => g !== null)) usage("--holdout and --frozen report only; they take no gates");

// A fake marketplace: only the files that carry discovery metadata, copied from the real plugins.
const work = mkdtempSync(join(tmpdir(), "discovery-eval-"));
const catalog = join(work, "catalog");
mkdirSync(join(catalog, ".claude-plugin"), { recursive: true });
writeFileSync(join(catalog, ".claude-plugin", "marketplace.json"), JSON.stringify({ name: "pro-dev-skillset", plugins: [] }));
for (const name of readdirSync(join(ROOT, "plugins"))) {
  for (const f of ["specialist.json", "discovery.json"]) {
    const src = join(ROOT, "plugins", name, f);
    if (!existsSync(src)) continue;
    mkdirSync(join(catalog, "plugins", name), { recursive: true });
    cpSync(src, join(catalog, "plugins", name, f));
  }
  const skills = join(ROOT, "plugins", name, "skills");
  if (existsSync(join(catalog, "plugins", name)) && existsSync(skills)) {
    for (const s of readdirSync(skills)) {
      const md = join(skills, s, "SKILL.md");
      if (!existsSync(md)) continue;
      mkdirSync(join(catalog, "plugins", name, "skills", s), { recursive: true });
      cpSync(md, join(catalog, "plugins", name, "skills", s, "SKILL.md"));
    }
  }
}

const harness = `
import importlib.util, json, os, re, sys, tempfile

scripts, catalog, work = sys.argv[1], sys.argv[2], sys.argv[3]
payload = json.load(sys.stdin)

spec = importlib.util.spec_from_file_location("nudge", os.path.join(scripts, "capability-nudge.py"))
nudge = importlib.util.module_from_spec(spec); spec.loader.exec_module(nudge)
cm = nudge._load("capability_match.py")

os.environ["PRO_DEV_HOST"] = "claude"
os.environ["PRO_DEV_DISCOVERY_CATALOG"] = catalog
os.environ.pop("PRO_DEV_DISCOVERY_DISABLED", None)

INSTALL = re.compile(r"The (\\S+) plugin from the")
INSTALLED = re.compile(r"the (\\S+) plugin is installed and enabled")
RESUME = re.compile(r"the (\\S+) plugin is now active")
WAIT = re.compile(r"the (\\S+) plugin is installed in this project but is not active")

def parse(text):
    if not text:
        return {"note": None, "resume": None, "wait": None}
    m, i, r, w = INSTALL.search(text), INSTALLED.search(text), RESUME.search(text), WAIT.search(text)
    note = m.group(1) if m else ("installed:" + i.group(1) if i else None)
    return {"note": note, "resume": r.group(1) if r else None, "wait": w.group(1) if w else None}

def world(tag, files, installed, disabled, config):
    base = os.path.join(work, tag)
    repo = os.path.join(base, "repo"); home = os.path.join(base, "home"); plugins = os.path.join(base, "plugins")
    for d in (os.path.join(repo, ".git"), home, plugins):
        os.makedirs(d, exist_ok=True)
    os.makedirs(os.path.join(base, "state"), mode=0o700, exist_ok=True)
    os.environ.update({"PRO_DEV_PLUGINS_ROOT": plugins, "PRO_DEV_CLAUDE_HOME": home,
                       "PRO_DEV_DISCOVERY_STATE": os.path.join(base, "state"),
                       "PRO_DEV_DISCOVERY_FILES": json.dumps(files)})
    recs = {}
    def save():
        with open(os.path.join(plugins, "installed_plugins.json"), "w") as fh:
            json.dump({"version": 2, "plugins": recs}, fh)
    def add(name):
        recs["%s@pro-dev-skillset" % name] = [{"scope": "project", "projectPath": repo, "version": "0.0.0",
                                              "installPath": os.path.join(catalog, "plugins", name)}]
        save()
    save()
    for n in installed:
        add(n)
    flags = {}
    def write_flags():
        os.makedirs(os.path.join(repo, ".claude"), exist_ok=True)
        with open(os.path.join(repo, ".claude", "settings.json"), "w") as fh:
            json.dump({"enabledPlugins": flags}, fh)
    for n in disabled:
        flags["%s@pro-dev-skillset" % n] = False
    if flags:
        write_flags()
    if config:
        os.makedirs(os.path.join(repo, ".claude"), exist_ok=True)
        with open(os.path.join(repo, ".claude", "pro-dev.json"), "w") as fh:
            json.dump(config, fh)
    return repo, add, flags, write_flags

def hook(repo, sid, prompt, env=None):
    env = env or {}
    for k, v in env.items():
        os.environ["PRO_DEV_DISCOVERY_" + k] = str(v)
    try:
        return parse(nudge.run({"prompt": prompt, "cwd": repo, "session_id": sid}))
    finally:
        for k in env:
            os.environ.pop("PRO_DEV_DISCOVERY_" + k, None)

out = {"singles": [], "convs": []}
for i, c in enumerate(payload["singles"]):
    repo, *_ = world("s%d" % i, [], [], [], None)
    out["singles"].append(hook(repo, "single-%d" % i, c["prompt"]))

for ci, c in enumerate(payload["convs"]):
    repo, add, flags, write_flags = world("c%d" % ci, c.get("files", []), c.get("installed", []), c.get("disabled", []), c.get("config"))
    for n in c.get("declined", []):
        cm.set_declined(repo, n)
    sess = 1
    res = []
    for t in c["turns"]:
        for ev in t.get("events", []):
            if "install" in ev: add(ev["install"])
            if "decline" in ev: cm.set_declined(repo, ev["decline"])
            if "dismiss" in ev: cm.dismiss(repo, ev["dismiss"], cm.session_key(cm.find_repo(repo), "conv-%d-%d" % (ci, sess)))
            if "disable" in ev:
                flags["%s@pro-dev-skillset" % ev["disable"]] = False; write_flags()
            if "enable" in ev:
                flags.pop("%s@pro-dev-skillset" % ev["enable"], None); write_flags()
            if ev.get("newSession"): sess += 1
        res.append(hook(repo, "conv-%d-%d" % (ci, sess), t["prompt"], t.get("env")))
    out["convs"].append(res)
print(json.dumps(out))
`;

const t0 = Date.now();
const childEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("PRO_DEV_DISCOVERY_")));
const r = spawnSync("python3", ["-c", harness, SCRIPTS, catalog, work], {
  input: JSON.stringify({ singles, convs }), encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: childEnv,
});
rmSync(work, { recursive: true, force: true });
if (r.error || r.status !== 0) {
  console.error("discovery-eval: the Python harness failed\n" + (r.stderr || r.error));
  process.exit(1);
}
const got = JSON.parse(r.stdout);
const ms = Date.now() - t0;

// single prompts
let tp = 0, fp = 0, fn = 0, negs = 0, negHits = 0;
const misses = [];
singles.forEach((c, i) => {
  const note = got.singles[i].note;
  const hit = note && !note.startsWith("installed:") ? note : null;
  if (c.expect) {
    if (hit === c.expect) tp++;
    else { fn++; misses.push({ kind: "missed", prompt: c.prompt, expect: c.expect, got: hit }); }
    if (hit && hit !== c.expect) { fp++; }
  } else {
    negs++;
    if (hit) { fp++; negHits++; misses.push({ kind: "false positive", prompt: c.prompt, expect: null, got: hit }); }
  }
});
const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
const fpr = negs === 0 ? 0 : negHits / negs;

// conversations
let turns = 0, turnOk = 0;
const convMisses = [];
convs.forEach((c, ci) => {
  c.turns.forEach((t, ti) => {
    turns++;
    const g = got.convs[ci][ti];
    const wantNote = t.expect ?? null, wantResume = t.resume ?? null, wantWait = t.wait ?? null;
    if (g.note === wantNote && g.resume === wantResume && g.wait === wantWait) turnOk++;
    else convMisses.push(`${c.id} turn ${ti + 1}: expected note ${wantNote} resume ${wantResume} wait ${wantWait}, got note ${g.note} resume ${g.resume} wait ${g.wait} - "${t.prompt}"`);
  });
});

const pct = (x) => (100 * x).toFixed(1) + "%";
console.log(`single prompts: ${singles.length} (${singles.filter((c) => c.expect).length} positive, ${negs} expect nothing)`);
console.log(`  precision ${pct(precision)} (${tp}/${tp + fp})  recall ${pct(recall)} (${tp}/${tp + fn})  false-positive rate on negatives ${pct(fpr)} (${negHits}/${negs})`);
if (convs.length) console.log(`conversations: ${convs.length} sessions, ${turns} turns, ${turnOk} correct (${pct(turnOk / turns)})`);
if (verbose || misses.length || convMisses.length) {
  for (const m of misses) console.log(`  ${m.kind}: "${m.prompt}" expected ${m.expect} got ${m.got}`);
  for (const m of convMisses) console.log(`  conversation: ${m}`);
}
console.log(`ran in ${(ms / 1000).toFixed(1)}s`);

const fails = [];
if (gates.precision !== null && precision < gates.precision) fails.push(`precision ${pct(precision)} is below ${pct(gates.precision)}`);
if (gates.recall !== null && recall < gates.recall) fails.push(`recall ${pct(recall)} is below ${pct(gates.recall)}`);
if (gates.fpr !== null && fpr > gates.fpr) fails.push(`false-positive rate ${pct(fpr)} is above ${pct(gates.fpr)}`);
if (convMisses.length) fails.push(`${convMisses.length} conversation turn(s) differ from expectation`);
if (fails.length) {
  for (const f of fails) console.error("FAIL: " + f);
  process.exit(1);
}
