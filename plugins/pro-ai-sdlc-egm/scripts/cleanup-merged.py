#!/usr/bin/env python3
"""cleanup-merged - remove the worktrees and branches a shipped change leaves behind.

Usage:
  cleanup-merged.py [--repo DIR] [--remote NAME] [--apply] [--json]

Dry run by default: prints a table of what it would remove and what it keeps, each with a reason.
--apply acts on the rows marked remove. Nothing here is ever forced past a safety rule.

Worktrees: removed only when they have no uncommitted or untracked changes (node_modules and
git-ignored files do not count) and either their branch has a MERGED pull request or they are
detached at a commit already on the default branch. Never the main worktree, a locked worktree
or the folder the command runs in.
Local branches: deleted with -D only when the branch has a MERGED pull request or every change
on it is already on the default branch (an ancestor, patch-equivalent or file-equal). Never the
default branch, the branch checked out in the repo or one checked out in a kept worktree.
Remote branches: deleted only when a MERGED pull request owns them and no OPEN pull request uses
them as head or base (deleting a base closes the pull request). Never the default branch.
A merged pull request only counts while the branch still points at that pull request's head, so
commits added after the merge keep the branch.

Without gh, or when gh fails, the pull request rules are skipped and the table says so; branches
whose changes are already on the default branch are still cleaned.

Python 3 standard library only. Exit 0 when done (or on a dry run), 1 when an apply step failed,
2 when the folder is not a git repository.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

TIMEOUT = 120


def run(cmd, cwd):
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=TIMEOUT)
        return r.returncode, r.stdout, r.stderr
    except (OSError, subprocess.TimeoutExpired) as e:
        return 127, "", str(e)


def git(repo, *args):
    return run(["git", "-C", repo, *args], repo)


def real(p):
    return os.path.realpath(p)


def inside(child, parent):
    c, p = real(child), real(parent)
    return c == p or c.startswith(p + os.sep)


class Ctx:
    def __init__(self, repo, remote):
        self.repo = repo
        self.remote = remote
        self.gh_ok = False
        self.gh_note = ""
        self.default = None
        self.default_ref = None
        self.open_heads = set()
        self.open_bases = set()
        self._merged = {}

    def merged_prs(self, branch):
        """Merged PRs whose head branch is <branch>: a list of {number, headRefOid}; None when unknown."""
        if not self.gh_ok:
            return None
        if branch in self._merged:
            return self._merged[branch]
        code, out, _ = run(["gh", "pr", "list", "--state", "merged", "--head", branch,
                            "--json", "number,headRefOid,baseRefName", "--limit", "50"], self.repo)
        res = None
        if code == 0:
            try:
                data = json.loads(out or "[]")
                res = data if isinstance(data, list) else None
            except ValueError:
                res = None
        self._merged[branch] = res
        return res


def setup(ctx):
    repo = ctx.repo
    if shutil.which("gh") is None:
        ctx.gh_note = "gh is not installed: the pull request rules are skipped"
    else:
        code, out, err = run(["gh", "pr", "list", "--state", "open", "--json", "number,headRefName,baseRefName",
                              "--limit", "1000"], repo)
        if code != 0:
            ctx.gh_note = "gh could not list pull requests (%s): the pull request rules are skipped" % (
                (err or out).strip().splitlines()[0][:120] if (err or out).strip() else "no output")
        else:
            try:
                for pr in json.loads(out or "[]"):
                    ctx.open_heads.add(pr.get("headRefName"))
                    ctx.open_bases.add(pr.get("baseRefName"))
                ctx.gh_ok = True
            except ValueError:
                ctx.gh_note = "gh printed something that is not JSON: the pull request rules are skipped"
    # keep remote-tracking refs current; a failure only makes the comparison older
    if git(repo, "remote", "get-url", ctx.remote)[0] == 0:
        git(repo, "fetch", "--prune", "--quiet", ctx.remote)
    code, out, _ = git(repo, "symbolic-ref", "--short", "refs/remotes/%s/HEAD" % ctx.remote)
    cands = []
    if code == 0 and out.strip():
        cands.append(out.strip().split("/", 1)[-1])
    cands += ["main", "master"]
    for name in cands:
        for ref in ("refs/remotes/%s/%s" % (ctx.remote, name), "refs/heads/%s" % name):
            if git(repo, "rev-parse", "--verify", "--quiet", ref)[0] == 0:
                ctx.default = name
                ctx.default_ref = ref
                return True
    return False


def on_default(ctx, rev):
    """True when every change on <rev> is already on the default branch."""
    d = ctx.default_ref
    if git(ctx.repo, "merge-base", "--is-ancestor", rev, d)[0] == 0:
        return "its commits are on %s" % ctx.default
    code, out, _ = git(ctx.repo, "cherry", d, rev)
    if code == 0 and not any(l.startswith("+") for l in out.splitlines()):
        return "every change is patch-equivalent to one on %s" % ctx.default
    code, mb, _ = git(ctx.repo, "merge-base", d, rev)
    if code == 0 and mb.strip():
        code, files, _ = git(ctx.repo, "diff", "--name-only", mb.strip(), rev)
        names = [f for f in files.splitlines() if f]
        if code == 0 and names and git(ctx.repo, "diff", "--quiet", d, rev, "--", *names)[0] == 0:
            return "the files it changed are equal to %s" % ctx.default
    return None


def merged_for(ctx, branch, tip):
    """Why <branch> at <tip> counts as merged through a pull request, or None."""
    prs = ctx.merged_prs(branch)
    if not prs:
        return None
    for pr in prs:
        oid = pr.get("headRefOid")
        if not oid or oid == tip:
            return "merged pull request #%s" % pr.get("number")
    return None


def worktree_dirty(path):
    code, out, _ = run(["git", "-C", path, "status", "--porcelain", "--untracked-files=all"], path)
    if code != 0:
        return "status failed"
    bad = []
    for line in out.splitlines():
        p = line[3:].strip().strip('"')
        if line.startswith("??") and ("node_modules/" in p + "/" or p.endswith("node_modules")):
            continue
        bad.append(line)
    if bad:
        return "%d uncommitted or untracked change%s" % (len(bad), "" if len(bad) == 1 else "s")
    return None


def list_worktrees(repo):
    code, out, _ = git(repo, "worktree", "list", "--porcelain")
    items, cur = [], None
    for line in out.splitlines():
        if line.startswith("worktree "):
            cur = {"path": line[9:], "branch": None, "head": None, "detached": False, "locked": False, "prunable": False}
            items.append(cur)
        elif cur is None:
            continue
        elif line.startswith("HEAD "):
            cur["head"] = line[5:]
        elif line.startswith("branch "):
            cur["branch"] = line[7:].replace("refs/heads/", "", 1)
        elif line == "detached":
            cur["detached"] = True
        elif line.startswith("locked"):
            cur["locked"] = True
        elif line.startswith("prunable"):
            cur["prunable"] = True
    return items


def plan(ctx):
    repo = ctx.repo
    rows = []  # (kind, name, action, reason, extra)
    wts = list_worktrees(repo)
    main_path = wts[0]["path"] if wts else repo
    kept_branches = {}  # branch -> worktree path, for worktrees that stay
    cwd = os.getcwd()

    for wt in wts[1:]:
        path, br = wt["path"], wt["branch"]
        name = path
        if wt["prunable"]:
            rows.append(("worktree", name, "remove", "its folder is gone (git worktree prune)", {"path": path, "prune": True}))
            continue
        if wt["locked"]:
            rows.append(("worktree", name, "keep", "locked", None))
            if br:
                kept_branches[br] = path
            continue
        if inside(cwd, path):
            rows.append(("worktree", name, "keep", "the command is running inside it", None))
            if br:
                kept_branches[br] = path
            continue
        dirty = worktree_dirty(path) if os.path.isdir(path) else None
        if dirty:
            rows.append(("worktree", name, "keep", dirty, None))
            if br:
                kept_branches[br] = path
            continue
        why = None
        if br:
            if br == ctx.default:
                rows.append(("worktree", name, "keep", "checked out on the default branch", None))
                kept_branches[br] = path
                continue
            if br in ctx.open_heads:
                rows.append(("worktree", name, "keep", "branch %s has an open pull request" % br, None))
                kept_branches[br] = path
                continue
            why = merged_for(ctx, br, wt["head"])
            if why:
                why = "branch %s: %s" % (br, why)
        elif wt["detached"] and wt["head"]:
            if git(repo, "merge-base", "--is-ancestor", wt["head"], ctx.default_ref)[0] == 0:
                why = "detached at %s, already on %s" % (wt["head"][:8], ctx.default)
        if why:
            rows.append(("worktree", name, "remove", why, {"path": path}))
        else:
            reason = "no merged pull request" if br else "detached at a commit not on %s" % ctx.default
            if br and not ctx.gh_ok:
                reason += " (gh unavailable)"
            rows.append(("worktree", name, "keep", reason, None))
            if br:
                kept_branches[br] = path

    removed_wt_branches = {r[4]["path"] for r in rows if r[2] == "remove" and r[4] and "path" in r[4]}

    # current branch of the main checkout
    code, cur, _ = git(main_path, "symbolic-ref", "--short", "-q", "HEAD")
    current = cur.strip() if code == 0 else None

    code, out, _ = git(repo, "for-each-ref", "--format=%(refname:short) %(objectname)", "refs/heads")
    for line in out.splitlines():
        if not line.strip():
            continue
        br, tip = line.rsplit(" ", 1)
        if br == ctx.default:
            rows.append(("local branch", br, "keep", "the default branch", None))
        elif br == current:
            rows.append(("local branch", br, "keep", "the current branch", None))
        elif br in kept_branches:
            rows.append(("local branch", br, "keep", "checked out in a kept worktree", None))
        elif br in ctx.open_heads:
            rows.append(("local branch", br, "keep", "has an open pull request", None))
        else:
            why = merged_for(ctx, br, tip) or on_default(ctx, tip)
            if why:
                rows.append(("local branch", br, "remove", why, {"branch": br}))
            else:
                reason = "no merged pull request and changes not on %s" % ctx.default
                if not ctx.gh_ok:
                    reason += " (gh unavailable)"
                rows.append(("local branch", br, "keep", reason, None))

    if git(repo, "remote", "get-url", ctx.remote)[0] != 0:
        rows.append(("remote branch", "(none)", "keep", "no remote named %s" % ctx.remote, None))
        return rows
    code, out, err = git(repo, "ls-remote", "--heads", ctx.remote)
    if code != 0:
        rows.append(("remote branch", "(none)", "keep", "could not list %s: %s" % (ctx.remote, err.strip()[:80]), None))
        return rows
    for line in out.splitlines():
        if "\t" not in line:
            continue
        sha, ref = line.split("\t", 1)
        br = ref.replace("refs/heads/", "", 1)
        name = "%s/%s" % (ctx.remote, br)
        if br == ctx.default:
            rows.append(("remote branch", name, "keep", "the default branch", None))
        elif not ctx.gh_ok:
            rows.append(("remote branch", name, "keep", "gh unavailable: cannot tell if it is merged", None))
        elif br in ctx.open_heads:
            rows.append(("remote branch", name, "keep", "head of an open pull request", None))
        elif br in ctx.open_bases:
            rows.append(("remote branch", name, "keep", "base of an open pull request", None))
        else:
            why = merged_for(ctx, br, sha)
            if why:
                rows.append(("remote branch", name, "remove", why, {"remote_branch": br}))
            else:
                prs = ctx.merged_prs(br)
                rows.append(("remote branch", name, "keep",
                             "has commits after its merged pull request" if prs else "no merged pull request", None))
    return rows


def apply(ctx, rows):
    repo = ctx.repo
    failed = 0
    results = []
    for kind, name, action, reason, extra in rows:
        if action != "remove" or not extra:
            continue
        if extra.get("prune"):
            continue
        if "path" in extra:
            # --force only skips git's own untracked check, which would trip on an untracked
            # node_modules; the dirty check above already vouched for the rest
            code, _, err = git(repo, "worktree", "remove", "--force", extra["path"])
            results.append((kind, name, code == 0, err.strip()))
    git(repo, "worktree", "prune")
    for kind, name, action, reason, extra in rows:
        if action != "remove" or not extra:
            continue
        if "branch" in extra:
            code, _, err = git(repo, "branch", "-D", extra["branch"])
            results.append((kind, name, code == 0, err.strip()))
        elif "remote_branch" in extra:
            code, _, err = git(repo, "push", ctx.remote, "--delete", extra["remote_branch"])
            results.append((kind, name, code == 0, err.strip()))
    for kind, name, ok, err in results:
        if not ok:
            failed += 1
    return results, failed


def table(rows, applied, failed_names=()):
    out = []
    w = [max([len(h)] + [len(str(r[i])) for r in rows]) for i, h in ((0, "kind"), (1, "name"), (2, "action"))]
    heads = ("kind", "name", "action")
    out.append("  ".join(h.ljust(w[i]) for i, h in enumerate(heads)) + "  why")
    for kind, name, action, reason, _ in rows:
        label = action
        if action == "remove":
            label = ("FAILED" if name in failed_names else "removed") if applied else "would remove"
        w2 = max(w[2], len(label))
        out.append("%s  %s  %s  %s" % (kind.ljust(w[0]), name.ljust(w[1]), label.ljust(w2), reason))
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser(prog="cleanup-merged.py", description="Remove merged worktrees and branches.")
    ap.add_argument("--repo", default=".", help="the repository (default: the current one)")
    ap.add_argument("--remote", default="origin")
    ap.add_argument("--apply", action="store_true", help="act; without it nothing changes")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()

    code, top, err = run(["git", "-C", a.repo, "rev-parse", "--show-toplevel"], a.repo if os.path.isdir(a.repo) else ".")
    if code != 0:
        print("cleanup-merged: %s is not a git repository" % a.repo, file=sys.stderr)
        return 2
    # work from the main worktree so the commands run in a folder that is never removed
    wts = list_worktrees(top.strip())
    repo = wts[0]["path"] if wts else top.strip()
    ctx = Ctx(repo, a.remote)
    if not setup(ctx):
        print("cleanup-merged: could not find a default branch (origin/HEAD, main or master)", file=sys.stderr)
        return 2

    rows = plan(ctx)
    results, failed = ([], 0)
    if a.apply:
        results, failed = apply(ctx, rows)

    if a.json:
        print(json.dumps({"repo": repo, "default": ctx.default, "applied": a.apply, "gh": ctx.gh_ok, "note": ctx.gh_note,
                          "rows": [{"kind": k, "name": n, "action": ac, "reason": r} for k, n, ac, r, _ in rows],
                          "failed": [{"name": n, "error": e} for _, n, ok, e in results if not ok]}, indent=2))
        return 1 if failed else 0

    print("cleanup-merged: %s, default branch %s, %s" % (repo, ctx.default, "applying" if a.apply else "dry run"))
    if ctx.gh_note:
        print("note: " + ctx.gh_note)
    print(table(rows, a.apply, {n for _, n, ok, _ in results if not ok}))
    removes = sum(1 for r in rows if r[2] == "remove")
    keeps = len(rows) - removes
    if a.apply:
        print("removed %d, kept %d, failed %d" % (removes - failed, keeps, failed))
        for _, n, ok, e in results:
            if not ok:
                print("failed: %s: %s" % (n, e), file=sys.stderr)
    else:
        print("would remove %d, keep %d; nothing changed. Run again with --apply to act." % (removes, keeps))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
