#!/usr/bin/env python3
"""Scope a design-to-implementation comparison for one change. Read-only: it writes no file.

  python3 design-drift.py scope --repo <dir> --intent <intent dir> [--base <ref>]

Prints JSON on stdout and exits 0. Exit 2 with one line on stderr for a bad argument.

It lists what the change touched (files, contracts, READMEs that were not updated), which of
those files the linked design names, and whether the full pro-egm drift audit is available.
It reads the design, the record and git, and never edits them: an edit to the design file
voids its approvals. The comparison itself is the design-drift-check skill's job.

Set PRO_DEV_EGM_STATUS=ready or absent to skip the pro-egm lookup (used by tests).
"""
import argparse
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import design as design_mod  # noqa: E402
import factory  # noqa: E402


class Refuse(Exception):
    pass


def git(root, *args):
    return factory.git(root, *args)


def default_branch(root):
    r = git(root, "symbolic-ref", "--short", "refs/remotes/origin/HEAD")
    if r.returncode == 0 and r.stdout.strip():
        return r.stdout.strip()
    for name in ("main", "master"):
        if git(root, "rev-parse", "--verify", "--quiet", name + "^{commit}").returncode == 0:
            return name
    return None


def resolve_base(root, given):
    ref = given or default_branch(root)
    if not ref:
        raise Refuse("design-drift: no default branch found; pass --base <ref>")
    if git(root, "rev-parse", "--verify", "--quiet", ref + "^{commit}").returncode != 0:
        raise Refuse(f"design-drift: unknown ref {ref!r}")
    mb = git(root, "merge-base", "HEAD", ref)
    return ref, (mb.stdout.strip() if mb.returncode == 0 and mb.stdout.strip() else ref)


def changed_files(root, point):
    names = set()
    r = git(root, "diff", "--name-only", "--no-renames", point)
    if r.returncode == 0:
        names.update(r.stdout.split("\n"))
    r = git(root, "ls-files", "--others", "--exclude-standard")
    if r.returncode == 0:
        names.update(r.stdout.split("\n"))
    return sorted(n for n in names if n and not n.startswith("intent/"))


def contract_kind(path):
    low = path.lower()
    base = low.rsplit("/", 1)[-1]
    segs = path.split("/")[:-1]
    ext = base.rsplit(".", 1)[-1] if "." in base else ""
    if re.match(r"^(openapi|swagger)", base) and ext in ("yaml", "yml", "json"):
        return "openapi"
    if re.match(r"^asyncapi", base) and ext in ("yaml", "yml", "json"):
        return "asyncapi"
    if ext == "proto":
        return "proto"
    if ext in ("graphql", "gql"):
        return "graphql"
    if "migrations" in [s.lower() for s in segs]:
        return "migration"
    if ext == "sql" and "db" in [s.lower() for s in segs]:
        return "migration"
    if ext in ("bicep", "tf"):
        return "iac"
    if base.endswith(".schema.json"):
        return "schema"
    if re.match(r"^appsettings.*\.json$", base) or base == ".env.example":
        return "public-config"
    return None


def nearest_readme(root, path):
    """Nearest README in the file's directory or an ancestor below the repo root.

    The root README counts only for a top-level file: a change deep in the tree
    rarely makes the repository's front page wrong, and flagging it on every
    change would bury the READMEs that sit next to the code.
    """
    d = os.path.dirname(path)
    top_level = d == ""
    while True:
        if d or top_level:
            for name in ("README.md", "readme.md"):
                cand = (d + "/" + name) if d else name
                if os.path.isfile(os.path.join(root, cand)):
                    return cand
        if not d:
            return None
        d = os.path.dirname(d)


def readmes_not_updated(root, changed):
    changed_set = set(changed)
    out = {}
    for f in changed:
        if f.lower().endswith("readme.md"):
            continue
        rd = nearest_readme(root, f)
        if rd and rd not in changed_set:
            out.setdefault(rd, []).append(f)
    return [{"readme": r, "because": sorted(v)} for r, v in sorted(out.items())]


def mentions(text, files):
    hits = []
    for f in files:
        base = f.rsplit("/", 1)[-1]
        if f in text or re.search(r"(?<![\w./-])" + re.escape(base) + r"(?![\w-])", text):
            hits.append(f)
    return hits


def full_audit(root, design_dir):
    cmd = f"/pro-egm:drift {design_dir}"
    forced = os.environ.get("PRO_DEV_EGM_STATUS", "").strip().lower()
    status = forced
    if forced not in ("ready", "absent"):
        status = "absent"
        try:
            r = subprocess.run([sys.executable, os.path.join(HERE, "pro-egm.py"), "--repo", root],
                               capture_output=True, text=True, timeout=60, stdin=subprocess.DEVNULL)
            status = json.loads(r.stdout).get("status", "absent")
        except (OSError, ValueError, subprocess.SubprocessError):
            status = "unreachable"
    if status == "ready":
        return {"status": "available", "command": cmd,
                "reason": "pro-egm is installed; run the command for the periodic full audit, not per change"}
    why = "pro-egm not installed" if status == "absent" else "pro-egm could not be reached"
    return {"status": "unavailable", "command": cmd, "reason": f"full drift audit unavailable: {why}"}


def scope(args):
    root = factory.repo_root(args.repo)
    try:
        folder, rel = design_mod.resolve_intent(root, args.intent)
    except design_mod.Refuse as e:
        raise Refuse(str(e).replace("design:", "design-drift:", 1))
    if not os.path.isfile(os.path.join(root, rel, "intent.md")):
        raise Refuse(f"design-drift: no intent.md in {rel}")
    ref, point = resolve_base(root, args.base)
    try:
        fm, _ = design_mod.intent_fields(root, rel)
        raw = fm.get("design", "").strip()
        design = design_mod.check_design_path(root, raw) if raw else None
    except design_mod.Refuse as e:
        raise Refuse(str(e).replace("design:", "design-drift:", 1))
    sha = approved = None
    text = ""
    if design:
        sha = design_mod.sha_of(os.path.join(root, design))
        text = design_mod.read(os.path.join(root, design)) or ""
        st = design_mod.state(root, args.intent)
        approved = bool(sha) and not st["missing"]
    changed = changed_files(root, point)
    contracts = [{"path": f, "kind": k} for f in changed for k in [contract_kind(f)] if k]
    audit_dir = os.path.dirname(design) if design else "docs/designs"
    note = ("Compare the design's relevant sections with the changed files; flag contracts the design does not mention."
            if design else
            "The intent links no design, so the comparison is limited to contracts and READMEs.")
    return {"schemaVersion": 1, "intent": rel, "design": design, "designSha": sha, "designApproved": approved,
            "base": ref, "changedFiles": changed, "designMentions": mentions(text, changed) if design else [],
            "contractsTouched": contracts, "readmesNotUpdated": readmes_not_updated(root, changed),
            "fullAudit": full_audit(root, audit_dir or "docs/designs"), "output": f"{rel}/drift.md", "note": note}


def main(argv):
    ap = argparse.ArgumentParser(prog="design-drift.py")
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("scope")
    p.add_argument("--repo", default=None)
    p.add_argument("--intent", required=True)
    p.add_argument("--base", default=None)
    try:
        args = ap.parse_args(argv)
    except SystemExit as e:
        return 2 if e.code else 0
    try:
        print(json.dumps(scope(args), indent=2))
        return 0
    except (Refuse, factory.Refuse, design_mod.Refuse) as e:
        print(str(e).split("\n")[0], file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
