#!/usr/bin/env python3
"""sdlc-status - where a change stands in this methodology, as JSON a host can read.

  sdlc-status.py [--repo DIR] [--json] [--id ID] [<change dir>]
  sdlc-status.py approve-plan [--repo DIR] [--approver NAME] <change dir>

The host (Mieruka, a chat panel, any tool) reads sdlc-methodology.json for the step list and
calls this script for everything else, so it carries no stage rules of its own. The contract
is docs/schemas/sdlc-status.schema.json in the marketplace repo (docs/methodology-manifest.md).
Run it with the project root as the working directory.

With a change dir (`intent/<folder>`, repo-relative) it prints that change's status.
With none it prints the same shape in describe mode: the facts that do not depend on one
change (step markers, criteria file, writable folders, subagents, tracked files).
The level comes from factory.py, ids.py is the duplicate-id rule and the build state follows
the plan the way execute-gate.py reads it. This script never writes except `approve-plan`,
which sets `Status: approved.` in plan.md; the host commits the file the status names.

Exit 0 with one JSON object, or exit 2 with a one-line reason on stderr.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import factory  # noqa: E402
import ids  # noqa: E402

SCHEMA_VERSION = 1
PREFIX = "pro-ai-sdlc:"
CRITERIA_FILE = "spec.md"
WRITABLE = ["intent/<slug>", "docs/decisions", "docs/adr"]
READONLY_AGENTS = ["pro-ai-sdlc:researcher"]
TRACKED = ["intent.md", "spec.md", "plan.md"]
APPROVE_LABEL = "Approve plan"

# Static facts per step, in order: the file or frontmatter line that marks it written and how it is approved.
STEPS = [
    {"key": "spec", "marker": {"file": "spec.md"}, "approval": None, "skipAtLevel1": False},
    {"key": "plan", "marker": {"file": "plan.md"}, "approval": {"planStatus": True}, "skipAtLevel1": False},
    {"key": "build", "marker": {"file": "plan.md"}, "approval": None, "skipAtLevel1": False},
]


class Refuse(Exception):
    pass


def read(path):
    try:
        with open(path, encoding="utf-8") as fh:
            return fh.read()
    except (OSError, UnicodeError):
        return None


def plan_status(text):
    m = re.search(r"^Status:[ \t]*([A-Za-z-]+)", text or "", re.M)
    return m.group(1).lower() if m else None


def built(text):
    """True when the plan's Done section names a build commit, the same rule execute-gate.py applies."""
    done = re.search(r"^## Done\s*$(.*?)(?=^## |\Z)", text or "", re.M | re.S)
    m = re.search(r"^-[ \t]*(?:\*\*)?Build commit:(?:\*\*)?[ \t]*(.*?)[ \t]*$", done.group(1), re.M) if done else None
    return bool(m and m.group(1) and not m.group(1).startswith("<"))


def branches(folder, cid):
    """The branch names a pull request for the change may use."""
    slug = factory.slug_of(folder)
    out = []
    for name in ([f"{cid}/build"] if cid else []) + [folder, slug]:
        if name not in out:
            out.append(name)
    return out


def static_facts():
    return {
        "criteriaFile": CRITERIA_FILE,
        "writable": list(WRITABLE),
        "readonlyAgents": list(READONLY_AGENTS),
        "tracked": list(TRACKED),
    }


def step_row(spec, state="todo", reason=""):
    return {"key": spec["key"], "state": state, "reason": reason, "marker": spec["marker"],
            "approval": spec["approval"], "skipAtLevel1": spec["skipAtLevel1"]}


def describe():
    return {"schemaVersion": SCHEMA_VERSION, "dir": None, "folder": None, "id": None, "level": None,
            "steps": [step_row(s) for s in STEPS], "next": None,
            "approve": {"label": APPROVE_LABEL, "script": "scripts/sdlc-status.py", "args": ["approve-plan"],
                        "commitFile": "plan.md"},
            "branches": [], **static_facts()}


def command(key, rel):
    return {"spec": f"/{PREFIX}spec {rel}/intent.md",
            "plan": f"/{PREFIX}plan {rel}/spec.md",
            "build": f"/{PREFIX}execute {rel}/plan.md"}[key]


def status(root, arg, cid_override=None):
    folder, rel = factory.folder_of(root, arg)
    intent = read(os.path.join(root, rel, "intent.md"))
    fm = factory.frontmatter(intent)[0] if intent is not None else {}
    cid = cid_override or fm.get("id") or None
    spec = read(os.path.join(root, rel, "spec.md"))
    plan = read(os.path.join(root, rel, "plan.md"))
    pstatus = plan_status(plan)
    plan_ok = pstatus in ("approved", "implemented")
    level, level_why = None, []
    if intent is not None:
        tip, _ = factory.default_tip(root)
        res = factory.level_for(root, tip, rel)
        level, level_why = res["level"], res["reasons"]
    dup = [ids.duplicate_line(s, f).replace("ids: ", "", 1) for s, f in (ids.duplicates(root) if cid else []) if s == cid]

    rows = []
    if intent is None:
        why = f"{rel}/intent.md does not exist"
        rows = [step_row(s, "blocked", why) for s in STEPS]
    else:
        spec_row = step_row(STEPS[0], "done" if spec is not None else "todo")
        if plan is not None:
            plan_row = step_row(STEPS[1], "approved" if plan_ok else "done",
                                "" if plan_ok else "plan.md is not approved yet" if pstatus != "rejected" else "plan.md was rejected")
        elif spec is None:
            plan_row = step_row(STEPS[1], "blocked", "there is no spec.md to plan from")
        else:
            plan_row = step_row(STEPS[1], "todo")
        if built(plan) or pstatus == "implemented":
            build_row = step_row(STEPS[2], "done")
        elif plan is None:
            build_row = step_row(STEPS[2], "blocked", "there is no plan.md to build")
        elif not plan_ok:
            build_row = step_row(STEPS[2], "blocked", f"plan.md Status is {pstatus or 'missing'}, not approved")
        elif dup:
            build_row = step_row(STEPS[2], "blocked", dup[0])
        else:
            build_row = step_row(STEPS[2], "todo")
        rows = [spec_row, plan_row, build_row]

    nxt = None
    approve = None
    awaiting = next((r for r in rows if r["approval"] and r["state"] == "done"), None)
    if awaiting:
        approve = {"label": APPROVE_LABEL, "script": "scripts/sdlc-status.py",
                   "args": ["approve-plan", rel], "commitFile": f"{rel}/plan.md"}
    for r in rows:
        if r["state"] in ("done", "approved", "skipped") and not (r is awaiting):
            continue
        key = r["key"]
        if r is awaiting:
            # The step is written and waits for a person (above level 1) or the host (level 1); the one after it is next.
            later = rows[rows.index(r) + 1]
            nxt = {"key": later["key"], "command": command(later["key"], rel), "needsPerson": (level or 1) > 1,
                   "blocked": later["reason"] or None}
        else:
            nxt = {"key": key, "command": command(key, rel),
                   "needsPerson": False, "blocked": r["reason"] if r["state"] == "blocked" else None}
            # Above level 1 a person reads the spec before the plan is written.
            if key == "plan" and (level or 1) > 1:
                nxt["needsPerson"] = True
        break
    return {"schemaVersion": SCHEMA_VERSION, "dir": rel, "folder": folder, "id": cid, "level": level,
            "levelReasons": level_why, "steps": rows, "next": nxt, "approve": approve,
            "branches": branches(folder, cid), **static_facts()}


def approve_plan(root, arg, approver):
    folder, rel = factory.folder_of(root, arg)
    path = os.path.join(root, rel, "plan.md")
    text = read(path)
    if text is None:
        raise Refuse(f"sdlc-status: {rel}/plan.md does not exist")
    if not re.search(r"^Status:.*$", text, re.M):
        raise Refuse(f"sdlc-status: {rel}/plan.md has no Status: line")
    line = f"Approver: {approver}, {factory.today()}."
    out = re.sub(r"^Status:.*$", "Status: approved.", text, count=1, flags=re.M)
    out = re.sub(r"^Approver:.*$", line, out, count=1, flags=re.M) if re.search(r"^Approver:.*$", out, re.M) \
        else out.replace("Status: approved.", f"Status: approved.\n{line}", 1)
    factory.evidence.write_atomic(path, out)
    print(json.dumps({"approved": f"{rel}/plan.md"}))


def main(argv):
    if argv and argv[0] == "approve-plan":
        p = argparse.ArgumentParser(prog="sdlc-status.py approve-plan")
        p.add_argument("--repo")
        p.add_argument("--approver", default="the owner")
        p.add_argument("dir")
        a = p.parse_args(argv[1:])
        try:
            approve_plan(factory.repo_root(a.repo), a.dir, a.approver)
        except (Refuse, factory.Refuse) as e:
            print(str(e), file=sys.stderr)
            return 2
        return 0
    p = argparse.ArgumentParser(prog="sdlc-status.py", description=__doc__.split("\n")[0])
    p.add_argument("--repo", help="a path inside the repo (default: the current directory)")
    p.add_argument("--json", action="store_true", help="accepted for clarity; the output is always JSON")
    p.add_argument("--id", help="the change id, when the intent has none yet")
    p.add_argument("dir", nargs="?", help="the change folder, intent/<folder>")
    a = p.parse_args(argv)
    try:
        root = factory.repo_root(a.repo)
        print(json.dumps(status(root, a.dir, a.id) if a.dir else describe()))
    except (Refuse, factory.Refuse) as e:
        print(str(e), file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
