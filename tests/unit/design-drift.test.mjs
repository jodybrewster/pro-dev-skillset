import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(ROOT, "plugins/pro-ai-sdlc-egm/scripts/design-drift.py");
const have = (tool) => spawnSync(tool, ["--version"], { encoding: "utf8" }).status === 0;
const skip = !have("git") || !have("python3") ? "git or python3 not found" : false;

const run = (cmd, args, cwd, env = {}) =>
  spawnSync(cmd, args, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", ...env } });
const git = (cwd, ...a) => run("git", a, cwd);

const INTENT = `---
id: TDO-1
source: idea
kind: change
status: accepted
risk: low
level: 2
created: 2026-11-18T10:00:00+00:00
author: Eve Engineer
design: docs/designs/x.md
---

# Intent: Charge
`;
const NO_DESIGN_INTENT = INTENT.replace("design: docs/designs/x.md\n", "");
const DESIGN = "# Payments\n\nThe charge is captured synchronously in `src/payments/charge.ts` with an idempotency key.\n";

function makeRepo({ intent = INTENT, design = DESIGN } = {}) {
  const repo = mkdtempSync(join(tmpdir(), "drift-"));
  const write = (rel, text) => { mkdirSync(dirname(join(repo, rel)), { recursive: true }); writeFileSync(join(repo, rel), text); };
  git(repo, "init", "-q", "-b", "main");
  git(repo, "config", "user.name", "Eve Engineer");
  git(repo, "config", "user.email", "eve@example.com");
  git(repo, "config", "commit.gpgsign", "false");
  write("intent/TDO-1-x/intent.md", intent);
  if (design) write("docs/designs/x.md", design);
  write("src/payments/charge.ts", "export const charge = () => 1;\n");
  write("src/payments/README.md", "# Payments\n");
  write("web/style.css", "a { color: red; }\n");
  write("README.md", "# Root\n");
  const commit = (msg) => { git(repo, "add", "-A"); git(repo, "commit", "-q", "-m", msg); };
  commit("base");
  git(repo, "checkout", "-q", "-b", "feature");
  return { repo, write, commit };
}
const scope = (repo, extra = [], env = {}) =>
  run("python3", [SCRIPT, "scope", "--repo", repo, "--intent", "intent/TDO-1-x", ...extra], repo, { PRO_DEV_EGM_STATUS: "absent", ...env });
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const out = (r) => { assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };

test("matching design lists the touched file as mentioned", { skip }, () => {
  const { repo, write, commit } = makeRepo();
  write("src/payments/charge.ts", "export const charge = () => 2;\n");
  write("src/payments/README.md", "# Payments\nupdated\n");
  commit("change");
  const j = out(scope(repo));
  assert.deepEqual(j.changedFiles, ["src/payments/README.md", "src/payments/charge.ts"]);
  assert.deepEqual(j.designMentions, ["src/payments/charge.ts"]);
  assert.deepEqual(j.contractsTouched, []);
  assert.deepEqual(j.readmesNotUpdated, []);
  assert.equal(j.design, "docs/designs/x.md");
  assert.equal(j.designApproved, false);
  assert.equal(j.output, "intent/TDO-1-x/drift.md");
  assert.equal(j.schemaVersion, 1);
  rmSync(repo, { recursive: true, force: true });
});

test("an openapi file the design does not name shows as a contract only", { skip }, () => {
  const { repo, write, commit } = makeRepo();
  write("api/openapi.yaml", "openapi: 3.0.0\n");
  write("db/migrations/001_init.sql", "select 1;\n");
  commit("contract");
  const j = out(scope(repo));
  assert.deepEqual(j.contractsTouched.map((c) => [c.path, c.kind]).sort(),
    [["api/openapi.yaml", "openapi"], ["db/migrations/001_init.sql", "migration"]]);
  assert.ok(!j.designMentions.includes("api/openapi.yaml"));
  rmSync(repo, { recursive: true, force: true });
});

test("a README that was not updated is listed with the files behind it", { skip }, () => {
  const { repo, write, commit } = makeRepo();
  write("src/payments/charge.ts", "export const charge = () => 3;\n");
  commit("change");
  const j = out(scope(repo));
  assert.deepEqual(j.readmesNotUpdated, [{ readme: "src/payments/README.md", because: ["src/payments/charge.ts"] }]);
  rmSync(repo, { recursive: true, force: true });
});

test("the root README counts only for a top-level file", { skip }, () => {
  const { repo, write, commit } = makeRepo();
  write("web/style.css", "a { color: blue; }\n");
  commit("deep change");
  assert.deepEqual(out(scope(repo)).readmesNotUpdated, [], "a deep change does not flag the root README");
  write("package.json", "{\"name\":\"shop\"}\n");
  commit("top-level change");
  assert.deepEqual(out(scope(repo)).readmesNotUpdated, [{ readme: "README.md", because: ["package.json"] }]);
  rmSync(repo, { recursive: true, force: true });
});

test("an intent with no design gets a limited comparison", { skip }, () => {
  const { repo, write, commit } = makeRepo({ intent: NO_DESIGN_INTENT, design: null });
  write("web/style.css", "a { color: blue; }\n");
  commit("css");
  const j = out(scope(repo));
  assert.equal(j.design, null);
  assert.equal(j.designSha, null);
  assert.equal(j.designApproved, null);
  assert.match(j.note, /limited to contracts and READMEs/);
  rmSync(repo, { recursive: true, force: true });
});

test("fullAudit follows pro-egm presence and names the design directory", { skip }, () => {
  const { repo, write, commit } = makeRepo();
  write("web/style.css", "a { color: blue; }\n");
  commit("css");
  let j = out(scope(repo, [], { PRO_DEV_EGM_STATUS: "absent" }));
  assert.equal(j.fullAudit.status, "unavailable");
  assert.match(j.fullAudit.reason, /full drift audit unavailable: pro-egm not installed/);
  j = out(scope(repo, [], { PRO_DEV_EGM_STATUS: "ready" }));
  assert.equal(j.fullAudit.status, "available");
  assert.equal(j.fullAudit.command, "/pro-egm:drift docs/designs");
  rmSync(repo, { recursive: true, force: true });
});

test("scope never changes the design, the record or the work tree", { skip }, () => {
  const { repo, write, commit } = makeRepo();
  write("intent/TDO-1-x/design-record.json", JSON.stringify({ reviews: [], approvals: [] }) + "\n");
  write("src/payments/charge.ts", "export const charge = () => 4;\n");
  commit("change");
  const d = join(repo, "docs/designs/x.md");
  const rec = join(repo, "intent/TDO-1-x/design-record.json");
  const before = [sha(d), sha(rec)];
  const status = git(repo, "status", "--porcelain").stdout;
  out(scope(repo));
  assert.deepEqual([sha(d), sha(rec)], before);
  assert.equal(git(repo, "status", "--porcelain").stdout, status);
  assert.equal(status, "");
  assert.ok(!existsSync(join(repo, "intent/TDO-1-x/drift.md")));
  rmSync(repo, { recursive: true, force: true });
});

test("a CSS-only change touches no contract and no design mention", { skip }, () => {
  const { repo, write, commit } = makeRepo();
  write("web/style.css", "a { color: green; }\n");
  commit("css");
  const j = out(scope(repo));
  assert.deepEqual(j.changedFiles, ["web/style.css"]);
  assert.deepEqual(j.contractsTouched, []);
  assert.deepEqual(j.designMentions, []);
  rmSync(repo, { recursive: true, force: true });
});

test("bad arguments exit 2 with one line on stderr", { skip }, () => {
  const { repo } = makeRepo();
  let r = run("python3", [SCRIPT, "scope", "--repo", repo, "--intent", "intent/TDO-9-none"], repo);
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim().split("\n").length, 1);
  r = scope(repo, ["--base", "no-such-ref"]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown ref/);
  r = run("python3", [SCRIPT, "scope", "--repo", repo], repo);
  assert.equal(r.status, 2);
  rmSync(repo, { recursive: true, force: true });
});
