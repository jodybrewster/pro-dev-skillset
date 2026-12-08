#!/usr/bin/env node
// Behaviour test for cleanup-merged.py, the script that removes merged worktrees and
// branches once a change has shipped. Every case runs against disposable git repos with a
// bare origin and a fake gh on PATH (a tiny python script reading a fixture file), with
// GIT_CONFIG_GLOBAL=/dev/null so the real user config never leaks in.
//
//   node tests/cleanup.mjs
//
// Also exported as runCleanupCases() for tests/check.mjs. The script has one canonical copy
// in pro-core and identical copies in pro-ai-sdlc, pro-ai-sdlc-egm and pro-ship; the last
// case fails when a copy drifts.

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync, rmSync, realpathSync, symlinkSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(ROOT, "plugins", "pro-core", "scripts", "cleanup-merged.py");
const COPIES = ["pro-ai-sdlc", "pro-ai-sdlc-egm", "pro-ship"].map((p) => join(ROOT, "plugins", p, "scripts", "cleanup-merged.py"));
const BASE_ENV = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };

const FAKE_GH = `#!/usr/bin/env python3
import json, os, sys
fx = json.load(open(os.environ["GH_FIXTURE"]))
a = sys.argv[1:]
if a[:2] != ["pr", "list"]:
    sys.exit(1)
state = a[a.index("--state") + 1]
if state == "open":
    print(json.dumps(fx.get("open", [])))
elif state == "merged":
    head = a[a.index("--head") + 1]
    print(json.dumps(fx.get("merged", {}).get(head, [])))
`;

function git(cwd, ...args) {
  return spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, encoding: "utf8", env: BASE_ENV });
}
const sha = (cwd, ref) => git(cwd, "rev-parse", ref).stdout.trim();

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

function commit(cwd, file, text, msg) {
  write(join(cwd, file), text);
  git(cwd, "add", "-A");
  git(cwd, "commit", "-q", "-m", msg);
}

function snapshot(repo) {
  return [git(repo, "worktree", "list", "--porcelain").stdout, git(repo, "branch", "--list").stdout, git(repo, "ls-remote", "--heads", "origin").stdout].join("\n--\n");
}

export function runCleanupCases() {
  const out = { skipped: null, results: [] };
  if (spawnSync("python3", ["--version"], { stdio: "ignore" }).error) return { ...out, skipped: "python3 not found on PATH" };
  if (spawnSync("git", ["--version"], { stdio: "ignore" }).error) return { ...out, skipped: "git not found on PATH" };

  const sandbox = realpathSync(mkdtempSync(join(tmpdir(), "cleanup-sandbox-")));
  const add = (id, ok, reason = "") => out.results.push({ id, expect: "pass", ok, reason: ok ? "" : reason });

  // fake gh on PATH, plus a PATH with git and python3 only for the no-gh case
  const bin = join(sandbox, "bin");
  mkdirSync(bin);
  write(join(bin, "gh"), FAKE_GH);
  chmodSync(join(bin, "gh"), 0o755);
  const nogh = join(sandbox, "path-no-gh");
  mkdirSync(nogh);
  for (const tool of ["git", "python3"]) {
    const found = spawnSync("sh", ["-c", `command -v ${tool}`], { encoding: "utf8" }).stdout.trim();
    if (found) symlinkSync(found, join(nogh, tool));
  }
  const fixture = join(sandbox, "gh.json");
  const setGh = (obj) => writeFileSync(fixture, JSON.stringify(obj));

  const run = (repo, args, { withGh = true, cwd } = {}) => {
    const env = { ...BASE_ENV, GH_FIXTURE: fixture, PATH: withGh ? `${bin}:${process.env.PATH}` : nogh };
    const r = spawnSync("python3", [SCRIPT, "--repo", repo, ...args], { cwd: cwd ?? repo, encoding: "utf8", env, timeout: 60_000 });
    return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
  };

  // a repo on main with a bare origin
  const makeRepo = (name) => {
    const origin = join(sandbox, `${name}-origin.git`);
    const repo = join(sandbox, name);
    git(sandbox, "init", "-q", "--bare", "-b", "main", origin);
    mkdirSync(repo);
    git(repo, "init", "-q", "-b", "main");
    commit(repo, "app.js", "1\n", "init");
    git(repo, "remote", "add", "origin", origin);
    git(repo, "push", "-q", "-u", "origin", "main");
    return repo;
  };
  const wtPath = (repo, slug) => `${repo}.${slug}`;
  const branchWorktree = (repo, slug) => {
    const p = wtPath(repo, slug);
    git(repo, "worktree", "add", "-q", "-b", slug, p, "main");
    commit(p, `${slug}.txt`, "x\n", `work on ${slug}`);
    git(p, "push", "-q", "-u", "origin", slug);
    return p;
  };
  const hasBranch = (repo, b) => git(repo, "rev-parse", "--verify", "--quiet", `refs/heads/${b}`).status === 0;
  const hasRemote = (repo, b) => git(repo, "ls-remote", "--heads", "origin", b).stdout.trim() !== "";

  try {
    // 1 a dirty worktree is kept even when its branch is merged
    {
      const repo = makeRepo("dirty");
      const wt = branchWorktree(repo, "dirty-work");
      writeFileSync(join(wt, "scratch.txt"), "unsaved\n");
      setGh({ merged: { "dirty-work": [{ number: 1, headRefOid: sha(wt, "HEAD") }] } });
      const r = run(repo, ["--apply"]);
      add("w1 a worktree with an untracked file is kept", r.status === 0 && existsSync(wt) && /uncommitted or untracked/.test(r.stdout), r.stdout + r.stderr);
      add("w1b its branch is kept too", hasBranch(repo, "dirty-work"));
    }

    // 2 a merged-branch worktree, its local branch and its remote branch go
    {
      const repo = makeRepo("merged");
      const wt = branchWorktree(repo, "done");
      writeFileSync(join(wt, "node_modules.keep"), "");
      mkdirSync(join(wt, "node_modules", "pkg"), { recursive: true });
      writeFileSync(join(wt, "node_modules", "pkg", "i.js"), "x");
      setGh({ merged: { done: [{ number: 7, headRefOid: sha(wt, "HEAD") }] } });
      git(repo, "merge", "-q", "--squash", "done");
      git(repo, "commit", "-q", "-m", "squash done");
      git(repo, "push", "-q", "origin", "main");
      rmSync(join(wt, "node_modules.keep"));
      const r = run(repo, ["--apply"]);
      add("w2 a merged branch's worktree is removed (node_modules ignored)", r.status === 0 && !existsSync(wt), r.stdout + r.stderr);
      add("w2b its local branch is deleted", !hasBranch(repo, "done"));
      add("w2c its remote branch is deleted", !hasRemote(repo, "done"));
      add("w2d main stays", hasBranch(repo, "main") && hasRemote(repo, "main") && existsSync(repo));
    }

    // 3 a worktree detached at a commit already on main goes
    {
      const repo = makeRepo("detached");
      const p = wtPath(repo, "plan-scratch");
      git(repo, "worktree", "add", "-q", "--detach", p, "main");
      commit(repo, "more.js", "2\n", "next");
      setGh({});
      const r = run(repo, ["--apply"]);
      add("w3 a worktree detached at a commit on main is removed", r.status === 0 && !existsSync(p), r.stdout + r.stderr);
      add("w3b a detached worktree off main with its own commit is kept", (() => {
        const q = wtPath(repo, "own");
        git(repo, "worktree", "add", "-q", "--detach", q, "main");
        commit(q, "own.txt", "z\n", "own work");
        const r2 = run(repo, ["--apply"]);
        return existsSync(q) && /not on main/.test(r2.stdout);
      })());
    }

    // 4 the base and head of an open PR are kept on the remote
    {
      const repo = makeRepo("open");
      const base = branchWorktree(repo, "stack-base");
      const head = branchWorktree(repo, "stack-head");
      const fin = branchWorktree(repo, "finished");
      setGh({
        open: [{ number: 5, headRefName: "stack-head", baseRefName: "stack-base" }],
        merged: {
          "stack-base": [{ number: 4, headRefOid: sha(base, "HEAD") }],
          "stack-head": [{ number: 3, headRefOid: sha(head, "HEAD") }],
          finished: [{ number: 2, headRefOid: sha(fin, "HEAD") }],
        },
      });
      const r = run(repo, ["--apply"]);
      add("b1 the base branch of an open PR stays on the remote", hasRemote(repo, "stack-base") && /base of an open pull request/.test(r.stdout), r.stdout + r.stderr);
      add("b2 the head branch of an open PR stays on the remote", hasRemote(repo, "stack-head"));
      add("b3 an unrelated merged branch is deleted on the remote", !hasRemote(repo, "finished"));
    }

    // 5 commits added after the merged PR keep the branch
    {
      const repo = makeRepo("reused");
      const wt = branchWorktree(repo, "reused-branch");
      const merged = sha(wt, "HEAD");
      commit(wt, "late.txt", "late\n", "after the merge");
      git(wt, "push", "-q", "origin", "reused-branch");
      setGh({ merged: { "reused-branch": [{ number: 9, headRefOid: merged }] } });
      const r = run(repo, ["--apply"]);
      add("b4 a branch with commits after its merged PR is kept everywhere", existsSync(wt) && hasBranch(repo, "reused-branch") && hasRemote(repo, "reused-branch"), r.stdout);
    }

    // 6 local branch with changes already on main (files equal) goes; an unmerged one stays
    {
      const repo = makeRepo("local");
      git(repo, "branch", "stale-same");
      git(repo, "checkout", "-q", "-b", "same-files");
      commit(repo, "feat.txt", "f\n", "feature");
      git(repo, "checkout", "-q", "main");
      commit(repo, "feat.txt", "f\n", "feature landed by hand");
      git(repo, "push", "-q", "origin", "main");
      git(repo, "checkout", "-q", "-b", "wip");
      commit(repo, "wip.txt", "w\n", "unmerged work");
      git(repo, "checkout", "-q", "main");
      setGh({});
      const r = run(repo, ["--apply"]);
      add("l1 a branch whose files are equal on main is deleted", !hasBranch(repo, "same-files") && !hasBranch(repo, "stale-same"), r.stdout + r.stderr);
      add("l2 a branch with unmerged work is kept", hasBranch(repo, "wip") && /changes not on main/.test(r.stdout));
      add("l3 the current branch is kept", hasBranch(repo, "main"));
    }

    // 7 dry run changes nothing and prints the table
    {
      const repo = makeRepo("dry");
      const wt = branchWorktree(repo, "dry-done");
      const det = wtPath(repo, "det");
      git(repo, "worktree", "add", "-q", "--detach", det, "main");
      git(repo, "branch", "spare");
      setGh({ merged: { "dry-done": [{ number: 3, headRefOid: sha(wt, "HEAD") }] } });
      const before = snapshot(repo);
      const r = run(repo, []);
      add("d1 a dry run changes nothing", snapshot(repo) === before && existsSync(wt) && existsSync(det), r.stdout);
      add("d2 a dry run prints what it would remove and why", r.status === 0 && /would remove/.test(r.stdout) && /merged pull request #3/.test(r.stdout) && /dry run/.test(r.stdout), r.stdout);
    }

    // 8 without gh the PR rules are skipped and said so
    {
      const repo = makeRepo("nogh");
      const wt = branchWorktree(repo, "needs-gh");
      const r = run(repo, ["--apply"], { withGh: false });
      add("n1 without gh the merged-PR rules are skipped with a note", r.status === 0 && /gh is not installed/.test(r.stdout) && existsSync(wt) && hasRemote(repo, "needs-gh"), r.stdout + r.stderr);
    }

    // 9 running from inside a linked worktree keeps that worktree
    {
      const repo = makeRepo("inside");
      const wt = branchWorktree(repo, "me");
      setGh({ merged: { me: [{ number: 1, headRefOid: sha(wt, "HEAD") }] } });
      const r = run(repo, ["--apply"], { cwd: wt });
      add("i1 the worktree the command runs in is kept", existsSync(wt) && /running inside/.test(r.stdout), r.stdout + r.stderr);
    }

    // 10 the copies stay identical to the canonical script
    const canon = readFileSync(SCRIPT, "utf8");
    for (const c of COPIES) add(`c1 ${c.split("/").slice(-3, -2)[0]} copy matches pro-core`, existsSync(c) && readFileSync(c, "utf8") === canon, "copy differs from plugins/pro-core/scripts/cleanup-merged.py");
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { skipped, results } = runCleanupCases();
  if (skipped) { console.log(`skipped: ${skipped}`); process.exit(0); }
  let bad = 0;
  for (const r of results) { if (!r.ok) { bad++; console.log(`FAIL ${r.id}: ${r.reason}`); } }
  console.log(`${results.length - bad}/${results.length} cleanup cases passed`);
  process.exit(bad ? 1 : 0);
}
