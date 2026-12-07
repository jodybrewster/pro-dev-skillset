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
The rules are the plugin's own and are called, not copied: the level is factory.py's, the
design state is design.py's, the duplicate-id rule is ids.py's, the plan checks and the change id are execute-gate.py's and the
slash commands are the ones in sdlc-methodology.json. The one check the gate also makes that this
script skips is the branch name on the local repo and origin, which needs the network.
This script writes only in `approve-plan`, which sets `Status: approved.` in a plan whose Status is
exactly draft; the host commits the file the status names.

Exit 0 with one JSON object, or exit 2 with a one-line reason on stderr.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import factory  # noqa: E402
import design  # noqa: E402
import ids  # noqa: E402

_spec = importlib.util.spec_from_file_location("execute_gate", os.path.join(HERE, "execute-gate.py"))
gate = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gate)

SCHEMA_VERSION = 1
CRITERIA_FILE = "plan.md"
WRITABLE = ["intent/<slug>", "docs/decisions", "docs/adr", "docs/designs"]
READONLY_AGENTS = ["pro-ai-sdlc-egm:researcher"]
TRACKED = ["intent.md", "design-record.json", "plan.md"]
APPROVE_LABEL = "Approve plan"
DESIGN_LABEL = "Approve design"

# Static facts per step, in order: the file or frontmatter line that marks it written and how it is approved.
STEPS = [
    {"key": "design", "marker": {"frontmatter": "design"}, "approval": {"script": "design.py", "args": ["check"]},
     "skipAtLevel1": True},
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


def command(key, rel):
    """The step's slash command from sdlc-methodology.json, {dir} filled in."""
    manifest = json.loads(read(os.path.join(os.path.dirname(HERE), "sdlc-methodology.json")) or "{}")
    for s in manifest.get("steps", []):
        if s.get("key") == key:
            return s["command"].replace("{dir}", rel)
    raise Refuse(f"sdlc-status: sdlc-methodology.json has no {key} step")


def change_id(path, override):
    """A well-formed --id, else the intent's id the way execute-gate.py reads it, else None (the slug names the branch)."""
    if override and gate.ID_RE.match(override):
        return override
    return gate.change_id(path)


def branches(folder, cid):
    """The branch names a pull request for the change may use."""
    slug = factory.slug_of(folder)
    out = []
    for name in ([f"{cid}/{part}" for part in ("build", "plan", "design")] if cid else []) + [folder, slug, f"{slug}-brief"]:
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
            "approve": {"label": DESIGN_LABEL, "script": "scripts/design.py", "args": ["approve", "--role", "all"],
                        "commitFile": "design-record.json"},
            "branches": [], **static_facts()}


def status(root, arg, id_override=None):
    folder, rel = factory.folder_of(root, arg)
    intent = read(os.path.join(root, rel, "intent.md"))
    cid = change_id(os.path.join(root, rel, "intent.md"), id_override) if intent is not None else None
    plan_rel = f"{rel}/plan.md"
    plan_path = os.path.join(root, plan_rel)
    plan = read(plan_path)
    value = gate.plan_value(plan) if plan is not None else None
    level, level_why = None, []
    if intent is not None:
        tip, _ = factory.default_tip(root)
        res = factory.level_for(root, tip, rel)
        level, level_why = res["level"], res["reasons"]
    dup = [ids.duplicate_line(s, f).replace("ids: ", "", 1) for s, f in (ids.duplicates(root) if cid else []) if s == cid]

    awaiting = None
    needs_person = False
    design_awaiting = False
    design_stuck = None
    if intent is None:
        why = f"{rel}/intent.md does not exist"
        rows = [step_row(s, "blocked", why) for s in STEPS]
    else:
        dstate = None
        if level == 1 and not factory.frontmatter(intent)[0].get("design", "").strip():
            design_row = step_row(STEPS[0], "skipped", "level 1 needs no design")
        else:
            try:
                dstate = design.state(root, rel)
            except design.Refuse as e:
                design_row = step_row(STEPS[0], "blocked", str(e).replace("design: ", "", 1))
            else:
                if dstate["design"] is None or dstate["sha"] is None:
                    design_row = step_row(STEPS[0], "todo", "; ".join(dstate["reasons"]))
                elif dstate["reasons"]:
                    design_row = step_row(STEPS[0], "done", "; ".join(dstate["reasons"]))
                else:
                    design_row = step_row(STEPS[0], "approved")
        design_ok = design_row["state"] in ("approved", "skipped")
        # design.py approve refuses without a committed design, a recorded review and no open concern.
        can_approve = bool(dstate and dstate["sha"] and dstate["committed"] and dstate["review"] is not None
                           and not dstate["open_concerns"] and dstate["missing"])
        if design_row["state"] == "done" and can_approve:
            design_awaiting = True
            awaiting = design_row
        elif design_row["state"] == "done":
            design_row["reason"] = "the design cannot be approved yet: " + design_row["reason"]
            design_stuck = design_row
        if plan is None:
            plan_row = step_row(STEPS[1])
        elif value == "rejected":
            plan_row = step_row(STEPS[1], "blocked", "plan.md was rejected")
            needs_person = True
        elif value == "implemented" or gate.build_commit(plan):
            plan_row = step_row(STEPS[1], "done", "plan.md is already built")
        elif value == "approved" and not gate.plan_unclean(root, plan_rel):
            plan_row = step_row(STEPS[1], "approved")
        elif value == "approved":
            plan_row = step_row(STEPS[1], "done", gate.plan_unclean(root, plan_rel))
            awaiting = awaiting or plan_row
        else:
            plan_row = step_row(STEPS[1], "done", f"plan.md Status is {value}, not approved")
            awaiting = awaiting or plan_row
            needs_person = value != "draft" or (level or 1) > 1
        if design_awaiting:
            needs_person = True
        if plan is None:
            build_row = step_row(STEPS[2], "blocked", "there is no plan.md to build")
        elif value == "implemented" or gate.build_commit(plan):
            build_row = step_row(STEPS[2], "done")
        else:
            why = gate.plan_problem(root, plan_rel, plan_path) or (dup[0] if dup else "")
            if not why and not design_ok:
                why = "the design is not ready to build: " + (design_row["reason"] or design_row["state"])
            build_row = step_row(STEPS[2], "blocked", why) if why else step_row(STEPS[2])
        rows = [design_row, plan_row, build_row]

    nxt = None
    approve = None
    if design_awaiting:
        approve = {"label": DESIGN_LABEL, "script": "scripts/design.py",
                   "args": ["--repo", ".", "approve", rel, "--role", "all"], "commitFile": f"{rel}/{design.RECORD}"}
    elif awaiting is not None and value == "draft":
        approve = {"label": APPROVE_LABEL, "script": "scripts/sdlc-status.py",
                   "args": ["approve-plan", rel], "commitFile": plan_rel}
    for r in rows:
        if r is design_stuck:
            # Written but missing a review or with an open concern: the design command is next and needs the person.
            nxt = {"key": r["key"], "command": command(r["key"], rel), "needsPerson": True, "blocked": None}
            break
        if r["state"] in ("approved", "skipped") or (r["state"] == "done" and r is not awaiting):
            continue
        if r is awaiting:
            # Written and waiting for approval or a commit: the step after it is next, blocked until that lands.
            later = rows[rows.index(r) + 1]
            nxt = {"key": later["key"], "command": command(later["key"], rel), "needsPerson": needs_person,
                   "blocked": later["reason"] or ("the design is not approved yet" if design_awaiting else None)}
        else:
            nxt = {"key": r["key"], "command": command(r["key"], rel),
                   "needsPerson": True if r["key"] == "design" else needs_person if r["key"] == "plan" else False,
                   "blocked": r["reason"] if r["state"] == "blocked" else None}
        break
    return {"schemaVersion": SCHEMA_VERSION, "dir": rel, "folder": folder, "id": cid, "level": level,
            "levelReasons": level_why, "steps": rows, "next": nxt, "approve": approve,
            "branches": branches(folder, cid), **static_facts()}


def approve_plan(root, arg, approver):
    folder, rel = factory.folder_of(root, arg)
    if re.search(r"[\r\n]", approver) or not approver.strip():
        raise Refuse("sdlc-status: the approver must be one non-empty line")
    if read(os.path.join(root, rel, "intent.md")) is None:
        raise Refuse(f"sdlc-status: {rel}/intent.md does not exist")
    path = os.path.join(root, rel, "plan.md")
    text = read(path)
    if text is None:
        raise Refuse(f"sdlc-status: {rel}/plan.md does not exist")
    value = gate.plan_value(text)
    if value == "missing":
        raise Refuse(f"sdlc-status: {rel}/plan.md has no Status: line")
    if value != "draft":
        raise Refuse(f"sdlc-status: {rel}/plan.md Status is {value}; only a draft plan can be approved")
    line = f"Approver: {approver.strip()}, {factory.today()}."
    out = re.sub(r"^Status:.*$", lambda m: "Status: approved.", text, count=1, flags=re.M)
    if re.search(r"^Approver:.*$", out, re.M):
        out = re.sub(r"^Approver:.*$", lambda m: line, out, count=1, flags=re.M)
    else:
        out = re.sub(r"^Status: approved\.$", lambda m: f"{m.group(0)}\n{line}", out, count=1, flags=re.M)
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
