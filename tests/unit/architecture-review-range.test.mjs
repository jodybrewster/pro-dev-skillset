import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// The architecture review command, the reviewer agent and its Codex twin must tell the reviewer the same
// thing about a diff range: resolve the merge base of the target and the head, then diff merge-base..head.
// A two-dot range from the target tip shows what the target gained after the branch point as reversions.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ARCH = join(ROOT, "plugins", "pro-architecture");
const FILES = {
  command: join(ARCH, "commands", "review.md"),
  agent: join(ARCH, "agents", "architecture-reviewer.md"),
  twin: join(ARCH, ".codex-plugin", "agents", "architecture-reviewer.toml"),
};
const text = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(p, "utf8")]));

const tmp = () => mkdtempSync(join(tmpdir(), "arch-range-"));
function git(cwd, ...args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}
function commit(repo, files, msg) {
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, p)), { recursive: true });
    writeFileSync(join(repo, p), body);
  }
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", msg);
}
function init(repo) {
  git(repo, "init", "-q", "-b", "main");
  git(repo, "config", "user.email", "t@example.com");
  git(repo, "config", "user.name", "t");
  git(repo, "config", "commit.gpgsign", "false");
}
const changed = (out) => out.split("\n").filter(Boolean).sort();

// A repository where main moves on after the branch point.
function advancedBase() {
  const repo = tmp();
  init(repo);
  commit(repo, { "orders.txt": "v1\n", "billing.txt": "v1\n" }, "base");
  git(repo, "checkout", "-q", "-b", "feature");
  commit(repo, { "feature.txt": "new\n" }, "feature work");
  git(repo, "checkout", "-q", "main");
  commit(repo, { "billing.txt": "v2\n", "ledger.txt": "added on main\n" }, "main moves on");
  return repo;
}

test("the old instruction (target..head) shows unrelated reversions when the base advanced", () => {
  const repo = advancedBase();
  const twoDot = changed(git(repo, "diff", "--name-only", "main..feature"));
  assert.deepEqual(twoDot, ["billing.txt", "feature.txt", "ledger.txt"], "main's own commits appear as reversions");
});

test("the fixed instruction (merge base to head) shows only the branch's change", () => {
  const repo = advancedBase();
  const mb = git(repo, "merge-base", "main", "feature");
  assert.deepEqual(changed(git(repo, "diff", "--name-only", `${mb}..feature`)), ["feature.txt"]);
  assert.deepEqual(changed(git(repo, "diff", "--name-only", "main...feature")), ["feature.txt"], "equivalent to the three-dot form");
});

test("a pull request head fetched by its pull ref (a fork head) is reviewed against the advanced target", () => {
  const origin = tmp();
  init(origin);
  commit(origin, { "orders.txt": "v1\n", "billing.txt": "v1\n" }, "base");
  const fork = tmp();
  git(fork, "clone", "-q", origin, ".");
  git(fork, "config", "user.email", "t@example.com");
  git(fork, "config", "user.name", "t");
  git(fork, "config", "commit.gpgsign", "false");
  git(fork, "checkout", "-q", "-b", "topic");
  commit(fork, { "feature.txt": "new\n" }, "feature work");
  const headOid = git(fork, "rev-parse", "HEAD");
  // the host keeps the head of every pull request, fork or not, under refs/pull/<n>/head
  git(origin, "fetch", "-q", fork, `${headOid}:refs/pull/7/head`);
  commit(origin, { "billing.txt": "v2\n", "ledger.txt": "added on main\n" }, "main moves on");

  const reviewer = tmp();
  git(reviewer, "clone", "-q", origin, ".");
  git(reviewer, "fetch", "-q", "origin", "pull/7/head");
  const head = git(reviewer, "rev-parse", "FETCH_HEAD");
  assert.equal(head, headOid);
  const mb = git(reviewer, "merge-base", "origin/main", head);
  assert.deepEqual(changed(git(reviewer, "diff", "--name-only", `${mb}..${head}`)), ["feature.txt"]);
  assert.notDeepEqual(changed(git(reviewer, "diff", "--name-only", `origin/main..${head}`)), ["feature.txt"]);
});

// Run the instruction the shipped text gives: pull the two inline commands out of each file, fill in the
// placeholders and execute them, so a wrong command in the text fails here and not only a wrong git idea.
function shippedRange(body) {
  const mb = body.match(/`(mb=\$\(git merge-base <target> <head>\))`/);
  const diff = body.match(/`(git diff \$mb\.\.<head>)`/);
  assert.ok(mb && diff, "the text carries the merge-base and the diff commands");
  return { mb: mb[1], diff: diff[1] };
}
function runShipped(body, repo, target, head) {
  const { mb, diff } = shippedRange(body);
  const fill = (c) => c.replaceAll("<target>", target).replaceAll("<head>", head);
  const r = spawnSync("sh", ["-c", `set -e; ${fill(mb)}; ${fill(diff)} --name-only`], { cwd: repo, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return changed(r.stdout);
}

for (const [name, body] of Object.entries(text)) {
  test(`${name}: the commands as written review only the branch when the base advanced`, () => {
    const repo = advancedBase();
    assert.deepEqual(runShipped(body, repo, "main", "feature"), ["feature.txt"]);
  });
  test(`${name}: the commands as written review a fetched PR head against an advanced target`, () => {
    const origin = tmp();
    init(origin);
    commit(origin, { "orders.txt": "v1\n", "billing.txt": "v1\n" }, "base");
    const fork = tmp();
    git(fork, "clone", "-q", origin, ".");
    git(fork, "config", "user.email", "t@example.com");
    git(fork, "config", "user.name", "t");
    git(fork, "config", "commit.gpgsign", "false");
    git(fork, "checkout", "-q", "-b", "topic");
    commit(fork, { "feature.txt": "new\n" }, "feature work");
    const oid = git(fork, "rev-parse", "HEAD");
    git(origin, "fetch", "-q", fork, `${oid}:refs/pull/7/head`);
    commit(origin, { "billing.txt": "v2\n", "ledger.txt": "added on main\n" }, "main moves on");
    const reviewer = tmp();
    git(reviewer, "clone", "-q", origin, ".");
    git(reviewer, "fetch", "-q", "origin", "pull/7/head");
    const head = git(reviewer, "rev-parse", "FETCH_HEAD");
    assert.deepEqual(runShipped(body, reviewer, "origin/main", head), ["feature.txt"]);
  });
}

const MB = "mb=$(git merge-base <target> <head>)";
const DIFF = "git diff $mb..<head>";

for (const [name, body] of Object.entries(text)) {
  test(`${name} says to compute the merge base and diff merge-base..head`, () => {
    assert.ok(body.includes(MB), `${name} lacks: ${MB}`);
    assert.ok(body.includes(DIFF), `${name} lacks: ${DIFF}`);
    assert.ok(body.includes("<target>...<head>"), `${name} lacks the three-dot equivalence`);
  });
  test(`${name} never tells the reviewer to diff a branch tip two-dot`, () => {
    assert.doesNotMatch(body, /git diff <base>\.\.<head>/);
    assert.doesNotMatch(body, /git diff <target>\.\.<head>/);
    assert.doesNotMatch(body, /origin\/<base>\.\.\.<headRefOid>/, "the old PR recipe is replaced by the resolved merge base");
  });
}

test("the command resolves the PR target and head, fork heads and an advanced base", () => {
  const c = text.command;
  assert.match(c, /baseRefName/);
  assert.match(c, /headRefOid/);
  assert.match(c, /pull\/<n>\/head/, "a fork head is fetched through the pull ref");
  assert.match(c, /fetch origin <baseRefName>|fetch origin "?<baseRefName>"?/, "the target is fetched so an advanced base is seen");
});

test("the agent and its Codex twin carry the same Load the context section", () => {
  const section = (s) => s.split("## Load the context yourself")[1].split("## Lenses")[0].trim();
  assert.equal(section(text.twin), section(text.agent));
});
