#!/usr/bin/env python3
"""Gate for /pro-ai-sdlc-egm:execute: may this plan be built?

  python3 execute-gate.py <path to plan.md>

Passes when the plan is tracked by git with no uncommitted changes, reads
"Status: approved", its Done section has no build commit yet and no branch
for the build exists locally or on origin.
The branch is <id>/build for plan.md and <id>/build-<module> for plan-<module>.md when the
intent's frontmatter holds an id: line (ADR-0026) and the slug when it does not.
When the intent's frontmatter names a design file (`design:`), the design must also pass
`design.py check`: reviewed and approved by the roles its level needs, for the version on disk.
Pass: exit 0 and one JSON line with slug, branch, change_id (null with no id), intent_dir
and default_branch.
Stop: exit 1 and a one-line reason on stderr.
"""
import json
import os
import re
import subprocess
import sys


def git(top, *args):
    return subprocess.run(["git", "-C", top, *args], capture_output=True, text=True, timeout=60)


def stop(reason):
    print(f"execute-gate: {reason}", file=sys.stderr)
    sys.exit(1)


def default_branch(top):
    r = git(top, "symbolic-ref", "--short", "refs/remotes/origin/HEAD")
    if r.returncode == 0 and r.stdout.strip():
        return r.stdout.strip().split("/", 1)[-1]
    for name in ("main", "master"):
        if git(top, "show-ref", "--verify", "--quiet", f"refs/remotes/origin/{name}").returncode == 0:
            return name
    return "main"


ID_RE = re.compile(r"^[A-Z]{2,6}-[1-9][0-9]*$")


def change_id(intent_md):
    """The id: value in the intent's frontmatter, or None when it is missing or malformed."""
    try:
        with open(intent_md, encoding="utf-8") as fh:
            lines = fh.read().replace("\r\n", "\n").split("\n")
    except (OSError, UnicodeDecodeError):
        return None
    if not lines or lines[0].strip() != "---":
        return None
    for ln in lines[1:]:
        if ln.strip() == "---":
            return None
        m = re.match(r"^id:\s*['\"]?([^'\"\s#]*)['\"]?\s*(?:#.*)?$", ln)
        if m:
            return m.group(1) if ID_RE.match(m.group(1)) else None
    return None


def names_design(intent_md):
    """True when the intent's frontmatter has a non-empty design: line."""
    try:
        with open(intent_md, encoding="utf-8") as fh:
            lines = fh.read().replace("\r\n", "\n").split("\n")
    except (OSError, UnicodeDecodeError):
        return False
    if not lines or lines[0].strip() != "---":
        return False
    for ln in lines[1:]:
        if ln.strip() == "---":
            return False
        if re.match(r"^design:\s*\S", ln):
            return True
    return False


def plan_value(text):
    """The plan's Status value minus a trailing period, or "missing". The gate needs it to equal "approved"."""
    status = re.search(r"^Status:\s*(.+?)\s*$", text, re.M)
    return status.group(1).rstrip(".").strip() if status else "missing"


def build_commit(text):
    """The Build commit named in the plan's Done section, or None while it is empty or a <placeholder>."""
    done = re.search(r"^## Done\s*$(.*?)(?=^## |\Z)", text, re.M | re.S)
    built = re.search(r"^-[ \t]*(?:\*\*)?Build commit:(?:\*\*)?[ \t]*(.*?)[ \t]*$", done.group(1), re.M) if done else None
    return built.group(1) if built and built.group(1) and not built.group(1).startswith("<") else None


def plan_unclean(top, rel):
    """Why the plan file is not committed as it stands, or None when it is tracked with no uncommitted change."""
    if git(top, "ls-files", "--error-unmatch", "--", rel).returncode != 0:
        return f"{rel} is not tracked by git; commit the plan first"
    if git(top, "status", "--porcelain", "--", rel).stdout.strip():
        return f"{rel} has uncommitted changes; commit the plan first"
    return None


def plan_text_problem(rel, text):
    """Why the plan text may not be built, or None: Status exactly approved and no Build commit yet."""
    value = plan_value(text)
    if value != "approved":
        return f"plan Status is {value}, not approved; approve it in {rel} and commit"
    commit = build_commit(text)
    if commit:
        return f"plan was already built (Build commit: {commit})"
    return None


def plan_problem(top, rel, plan):
    """Why this plan may not be built, or None: tracked, clean, Status exactly approved, not built yet.

    The same checks, in the same order, the command line runs. The status script calls the two halves
    (plan_unclean, plan_text_problem) instead of copying them."""
    unclean = plan_unclean(top, rel)
    if unclean:
        return unclean
    with open(plan, encoding="utf-8") as fh:
        return plan_text_problem(rel, fh.read())


def check():
    if len(sys.argv) != 2 or not sys.argv[1].strip():
        stop("usage: execute-gate.py <path to plan.md>")
    plan = os.path.abspath(sys.argv[1])
    if not os.path.isfile(plan):
        here = git(os.getcwd(), "rev-parse", "--show-toplevel").stdout.strip()
        plan = os.path.join(here, sys.argv[1]) if here else plan
    if not os.path.isfile(plan):
        stop(f"no plan at {sys.argv[1]}")

    top = git(os.path.dirname(plan), "rev-parse", "--show-toplevel").stdout.strip()
    if not top:
        stop(f"{sys.argv[1]} is not inside a git repository")
    top = os.path.realpath(top)
    rel = os.path.relpath(os.path.realpath(plan), top)

    problem = plan_problem(top, rel, plan)
    if problem:
        stop(problem)

    intent_dir = os.path.dirname(rel)
    # The folder name without its date or change id prefix: PDS-51-fix-greeting gives fix-greeting.
    slug = re.sub(r"^(?:\d{4}-\d{2}-\d{2}|[A-Z]{2,6}-[0-9]+)-", "", os.path.basename(intent_dir), count=1)
    if not slug:
        stop(f"cannot name a branch from {intent_dir or 'the repo root'}")
    cid = change_id(os.path.join(top, intent_dir, "intent.md"))
    if cid:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import ids
        for shared, folders in ids.duplicates(top):
            if shared == cid:
                stop(ids.duplicate_line(shared, folders).replace("ids: ", "", 1))
    if names_design(os.path.join(top, intent_dir, "intent.md")):
        here = os.path.dirname(os.path.abspath(__file__))
        chk = subprocess.run([sys.executable, os.path.join(here, "design.py"), "--repo", top, "check", intent_dir],
                             capture_output=True, text=True, timeout=120)
        if chk.returncode != 0:
            why = "; ".join(ln.replace("design: ", "", 1) for ln in chk.stderr.strip().splitlines()) or "design.py check failed"
            stop(f"the design is not ready to build: {why}")
    module = re.match(r"^plan-(.+)\.md$", os.path.basename(rel))
    branch = slug if not cid else f"{cid}/build-{module.group(1)}" if module else f"{cid}/build"
    if git(top, "show-ref", "--verify", "--quiet", f"refs/heads/{branch}").returncode == 0:
        stop(f"branch {branch} already exists locally")
    if git(top, "remote", "get-url", "origin").returncode != 0:
        stop("no origin remote; /pro-ai-sdlc-egm:execute pushes the branch and opens a pull request there")
    remote = git(top, "ls-remote", "--exit-code", "--heads", "origin", f"refs/heads/{branch}")
    if remote.returncode == 0:
        stop(f"branch {branch} already exists on origin")
    if remote.returncode != 2:
        stop("could not reach origin to check the branch name")

    print(json.dumps({"slug": slug, "branch": branch, "change_id": cid, "intent_dir": intent_dir,
                      "default_branch": default_branch(top)}))


def main():
    """The command line. A git that times out or cannot run is a one-line stop with exit 2, never a traceback."""
    try:
        check()
    except (subprocess.SubprocessError, OSError) as e:
        print(f"execute-gate: could not run a check: {e.__class__.__name__}: {e}", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
