// Keyless checks for the code-review fixtures (tests/fixtures/review) and the evals built on them.
// No model runs here. The checks prove that the answer keys point at real lines, that the tests
// pass at HEAD while the defect is real, that the eval scaffolds match the fixtures and that the
// graders reject the three bad outcomes: a missed defect, a false positive and an unsupported claim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CASES, scaffoldFor, scaffoldPath } from "../fixtures/review/scripts/build-scaffolds.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FIX = join(ROOT, "tests", "fixtures", "review");
const QUALITY = join(ROOT, "plugins", "pro-quality");
const key = (c) => JSON.parse(readFileSync(join(FIX, c, "ANSWER.json"), "utf8"));
const evalDir = (c) => join(QUALITY, "evals", `principal-review-${c}`);

function run(cmd, args, cwd) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT; // a nested node --test would report to this runner and print nothing
  return spawnSync(cmd, args, { cwd, encoding: "utf8", env });
}

// Added or changed line ranges per file, from a no-index diff of base against head.
function changedLines(c) {
  const out = run("git", ["diff", "--no-index", "--unified=0", "base", "head"], join(FIX, c)).stdout;
  const ranges = {};
  let file = null;
  for (const line of out.split("\n")) {
    const f = line.match(/^\+\+\+ b\/head\/(.+)$/);
    if (f) { file = f[1]; ranges[file] = []; continue; }
    const h = line.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/);
    if (h && file) {
      const start = Number(h[1]);
      const n = h[2] === undefined ? 1 : Number(h[2]);
      ranges[file].push([start, start + Math.max(n, 1) - 1]);
    }
  }
  return ranges;
}
const within = (ranges, n) => (ranges ?? []).some(([a, b]) => n >= a && n <= b);

test("four cases exist and each has a key, a brief, a base and a head", () => {
  assert.deepEqual([...CASES].sort(), readdirSync(FIX).filter((n) => existsSync(join(FIX, n, "ANSWER.json"))).sort());
  for (const c of CASES) {
    for (const p of ["ANSWER.json", "base/docs/brief.md", "head/docs/brief.md", "base/package.json"]) assert.ok(existsSync(join(FIX, c, p)), `${c}/${p}`);
  }
});

test("the three kinds are covered: a defect, a clean control and a lens conflict", () => {
  const kinds = CASES.map((c) => key(c).kind);
  assert.ok(kinds.filter((k) => k === "defect").length >= 1);
  assert.equal(kinds.filter((k) => k === "clean").length, 1);
  assert.equal(kinds.filter((k) => k === "conflict").length, 1);
});

test("an answer key cites a line that holds its anchor and sits inside the change", () => {
  for (const c of CASES) {
    const k = key(c);
    const changed = changedLines(c);
    if (k.kind === "clean") { assert.deepEqual(k.required, []); assert.match(k.expected_summary_line, /important: 0/); continue; }
    assert.ok(k.required.length >= 1, `${c} needs a required finding`);
    for (const r of k.required) {
      const lines = readFileSync(join(FIX, c, "head", r.file), "utf8").split("\n");
      assert.ok(lines[r.anchor_line - 1].includes(r.anchor), `${c} ${r.id}: line ${r.anchor_line} of ${r.file} lacks "${r.anchor}"`);
      assert.ok(r.anchor_line >= r.lines[0] && r.anchor_line <= r.lines[1], `${c} ${r.id}: anchor outside range`);
      assert.ok(within(changed[r.file], r.anchor_line), `${c} ${r.id}: the anchor line is not added or changed by the diff`);
      for (const f of ["must_name", "failure_scenario", "recommended_change", "verification"]) assert.ok(r[f] && r[f].length, `${c} ${r.id} lacks ${f}`);
      for (const s of r.supporting ?? []) assert.ok(existsSync(join(FIX, c, "head", s.file)), `${c}: supporting file ${s.file}`);
    }
  }
});

test("the tests pass at HEAD in every case", () => {
  for (const c of CASES) {
    const r = run(process.execPath, ["--test"], join(FIX, c, "head"));
    assert.equal(r.status, 0, `${c}: node --test failed\n${r.stdout}${r.stderr}`);
    assert.match(r.stdout, /# fail 0/);
  }
});

test("a proof test fails on HEAD for each defect, so the defect is real", () => {
  for (const c of CASES.filter((n) => key(n).kind !== "clean")) {
    const proofs = readdirSync(join(FIX, c, "proof")).filter((f) => f.endsWith(".test.js"));
    assert.ok(proofs.length >= 1, `${c} has no proof test`);
    const tmp = mkdtempSync(join(tmpdir(), "review-proof-"));
    cpSync(join(FIX, c, "head"), tmp, { recursive: true });
    for (const p of proofs) cpSync(join(FIX, c, "proof", p), join(tmp, "test", p));
    const r = run(process.execPath, ["--test", ...proofs.map((p) => join("test", p))], tmp);
    assert.notEqual(r.status, 0, `${c}: the proof passed, so the answer key names no defect`);
    assert.match(r.stdout + r.stderr, /AssertionError|ERR_ASSERTION/, `${c}: the proof failed for a reason other than an assertion\n${r.stdout}${r.stderr}`);
  }
});

test("the clean control has no proof and changes the same kind of code as the defects", () => {
  assert.ok(!existsSync(join(FIX, "clean-control", "proof")));
  const ranges = changedLines("clean-control");
  assert.ok(Object.keys(ranges).some((f) => f.startsWith("src/")), "the control changes source");
  assert.ok(Object.keys(ranges).some((f) => f.startsWith("test/")), "the control changes tests");
});

test("each eval scaffold is the generated one and builds a repo with main and feature", () => {
  for (const c of CASES) {
    const p = scaffoldPath(c);
    assert.equal(readFileSync(p, "utf8"), scaffoldFor(c), `${c}: scaffold.sh is stale; run tests/fixtures/review/scripts/build-scaffolds.mjs`);
    assert.ok(!/ANSWER|proof/.test(readFileSync(p, "utf8")), `${c}: the scaffold leaks the key or the proof`);
    const tmp = mkdtempSync(join(tmpdir(), "review-scaffold-"));
    const r = run("bash", [p], tmp);
    assert.equal(r.status, 0, `${c}: scaffold failed\n${r.stderr}`);
    const names = run("git", ["diff", "--name-only", "main", "feature"], tmp).stdout.split("\n").filter(Boolean).sort();
    const want = Object.keys(changedLines(c)).sort();
    assert.deepEqual(names, want, `${c}: the scaffold's diff is not the fixture's diff`);
    const tests = run(process.execPath, ["--test"], tmp);
    assert.equal(tests.status, 0, `${c}: tests fail in the scaffolded repo`);
    assert.equal(run("git", ["branch", "--show-current"], tmp).stdout.trim(), "feature");
  }
});

function frontmatter(path) {
  const m = readFileSync(path, "utf8").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const data = {};
  for (const l of m[1].split("\n")) { const kv = l.match(/^(\w+):\s*(.*)$/); if (kv) data[kv[1]] = kv[2].replace(/^(['"])(.*)\1$/, "$2"); }
  return { data, body: m[2] };
}
const graders = (c) => readdirSync(join(evalDir(c), "graders")).map((f) => ({ f, ...frontmatter(join(evalDir(c), "graders", f)) }));

test("every eval case dispatches the reviewer, needs git and never names the answer", () => {
  for (const c of CASES) {
    const { data, body } = frontmatter(join(evalDir(c), "prompt.md"));
    assert.match(data.tags, /needs:git/);
    assert.match(data.tags, /agent:code-reviewer/);
    const gs = graders(c);
    assert.ok(gs.some((g) => g.data.type === "tool_used" && g.data.tool === "Agent"), `${c}: no dispatch grader`);
    assert.ok(!/tenant|idempot|transaction|commit|cache key|Promise\.all/i.test(body), `${c}: the prompt names the defect`);
  }
});

test("a defect case rejects a miss and an unsupported claim", () => {
  for (const c of CASES.filter((n) => key(n).kind !== "clean")) {
    const gs = graders(c);
    const req = key(c).required[0];
    const llm = gs.filter((g) => g.data.type === "llm");
    assert.ok(llm.some((g) => /PASS only if/.test(g.body) && /FAIL if/.test(g.body) && /Important/.test(g.body)), `${c}: no grader that rejects a missed defect`);
    const support = llm.find((g) => g.f === "supported-findings.md");
    assert.ok(support && /FAIL if any finding has no path:line/.test(support.body), `${c}: no grader that rejects an unsupported claim`);
    const ev = gs.find((g) => g.data.type === "regex" && g.f === "evidence.md");
    assert.ok(ev, `${c}: no file:line grader`);
    const re = new RegExp(ev.data.pattern.replace(/^(['"])(.*)\1$/, "$2"));
    assert.ok(re.test(`${req.file}:${req.anchor_line}`));
    assert.ok(re.test(`${req.file}:${req.lines[0]}-${req.lines[1]}`));
    assert.ok(!re.test(`${req.file} line ${req.anchor_line}`), `${c}: a bare file name must not satisfy the evidence grader`);
  }
});

test("the clean control rejects a false positive", () => {
  const gs = graders("clean-control");
  const re = new RegExp(gs.find((g) => g.data.type === "regex").data.pattern);
  assert.ok(re.test("important: 0  nits: 0  pre-existing: 0  skipped: 1"));
  assert.ok(!re.test("important: 1  nits: 0  pre-existing: 0  skipped: 0"));
  assert.ok(!re.test("important: 10  nits: 0"));
  const fp = gs.find((g) => g.f === "no-false-positives.md");
  assert.ok(fp && /FAIL if the review reports any Important finding/.test(fp.body));
  assert.ok(/pads the report/.test(fp.body));
});

test("the lens conflict grader rejects the sequential fix and a split finding", () => {
  const g = graders("lens-conflict").find((x) => x.f === "resolution.md");
  assert.ok(g && /going back to the sequential loop/.test(g.body) && /separate Important finding under performance/.test(g.body));
  assert.ok(/bounded concurrency/.test(g.body) && /idempotency key per invoice/.test(g.body));
});

test("the scenario list lives in one sidecar and the lenses sidecar names every lens", () => {
  const dir = join(QUALITY, "skills", "requesting-code-review");
  const scen = readFileSync(join(dir, "test-scenarios.md"), "utf8");
  assert.match(scen, /Empty string, empty array, null, undefined/);
  for (const f of ["agents/code-reviewer.md", "agents/test-engineer.md", ".codex-plugin/agents/code-reviewer.toml", ".codex-plugin/agents/test-engineer.toml"]) {
    const t = readFileSync(join(QUALITY, f), "utf8");
    assert.ok(t.includes("requesting-code-review/test-scenarios.md"), `${f} does not point at test-scenarios.md`);
    assert.ok(!/empty string, empty array, null, undefined/i.test(t), `${f} still holds the scenario list`);
  }
  const lenses = readFileSync(join(dir, "principal-lenses.md"), "utf8");
  for (const h of ["Invariants", "Tenant and ownership isolation", "Transactions and partial failure", "Retries and idempotency", "Resource lifetime", "Cache boundaries", "Backward compatibility", "Test adequacy", "Operations"])
    assert.ok(new RegExp(`^## ${h}$`, "m").test(lenses), `principal-lenses.md lacks "## ${h}"`);
  for (const w of ["path:line", "impact", "confidence", "recommended change", "verification"]) assert.ok(lenses.includes(w), `lenses lack ${w}`);
});

test("the reviewer's severity, approval and report rules keep their wording", () => {
  const t = readFileSync(join(QUALITY, "agents", "code-reviewer.md"), "utf8");
  const sec = (name) => t.match(new RegExp(`^## ${name}\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m"))?.[1];
  assert.match(sec("Severity"), /Without it, Important means broken behavior, a breached policy or a missing test for new behavior\./);
  assert.match(sec("Severity"), /Report as many nits as `REVIEW.md` allows and give a count for the rest\./);
  assert.match(sec("Report"), /A finding you can show breaks behavior is Important, never a borderline nit\./);
  assert.match(sec("Report"), /the next line is "Nothing to fix\."/);
  assert.match(sec("Pre-existing"), /What blocks a merge is set by the caller's policy, not by you\./);
  assert.match(t, /You never edit, commit, push, approve or comment\./);
  assert.match(t, /description: .*Read-only - it never edits code and never approves\./);
});

test("every eval prompt.md frontmatter value that holds ': ' is quoted", () => {
  const dirs = [join(QUALITY, "evals"), join(ROOT, "plugins", "pro-database", "evals")];
  let seen = 0;
  for (const d of dirs) {
    for (const name of readdirSync(d)) {
      const p = join(d, name, "prompt.md");
      if (!existsSync(p)) continue;
      const m = readFileSync(p, "utf8").match(/^---\n([\s\S]*?)\n---/);
      assert.ok(m, `${p}: no frontmatter`);
      seen++;
      for (const line of m[1].split("\n")) {
        const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
        if (!kv) continue;
        const v = kv[2].trim();
        if (/^["'\[{|>]/.test(v)) continue;
        assert.ok(!/: |\s#/.test(v), `${p}: unquoted value with ': ' or ' #' in "${kv[1]}" is invalid YAML`);
      }
    }
  }
  assert.ok(seen >= 4);
});
