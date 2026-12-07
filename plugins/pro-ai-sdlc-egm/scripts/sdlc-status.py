#!/usr/bin/env python3
"""sdlc-status - where a change stands in this methodology, as JSON a host can read.

  sdlc-status.py [--repo DIR] [--json] [--id ID] [--approver NAME] [<change dir>]
  sdlc-status.py approve-plan [--repo DIR] [--approver NAME] <change dir>

The host (Mieruka, a chat panel, any tool) reads sdlc-methodology.json for the step list and
calls this script for everything else, so it carries no stage rules of its own. The contract
is docs/schemas/sdlc-status.schema.json in the marketplace repo (docs/methodology-manifest.md).
Run it with the project root as the working directory.

`--approver NAME` is the name the host will approve as. When given, every approval check uses it
instead of `git config user.name`, and the approve call the status returns names it (`--name NAME` for design.py
approve, `--approver NAME` for approve-plan), so the host runs the call as printed. A repo may name its roles by
convention ("the owner") rather than by a person; the host knows who is signed in and how the repo names them.
Without it the behaviour is unchanged.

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
import subprocess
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
MAX_APPROVER = 120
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


def check_approver(name):
    """The --approver name when it is one clean line of a sensible length, else exit 2 (Refuse)."""
    if name is None:
        return None
    if not name.strip() or len(name.strip()) > MAX_APPROVER or any(ord(c) < 32 or ord(c) == 127 for c in name):
        raise Refuse(f"sdlc-status: the approver must be one line of 1 to {MAX_APPROVER} characters with no control characters")
    return name.strip()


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


def branch_roles(folder, cid):
    """Branch name -> the step a pull request on it belongs to, in the order they are tried.

    Only `build` branches count as the change being built. `intent` marks the intent's own brief branch."""
    slug = factory.slug_of(folder)
    roles = {}
    for name, step in (([(f"{cid}/{part}", part) for part in ("build", "plan", "design")] if cid else [])
                       + [(folder, "build"), (slug, "build"), (f"{slug}-brief", "intent")]):
        roles.setdefault(name, step)
    return roles


def branches(folder, cid):
    """The branch names a pull request for the change may use."""
    return list(branch_roles(folder, cid))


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


def used_approver(root, given):
    """The name the approval checks use: the host's --approver, else the project's git user.name, else None."""
    if given:
        return given
    try:
        return factory.git(root, "config", "user.name").stdout.strip() or None
    except (subprocess.SubprocessError, OSError):
        return None


def describe(approver=None):
    return {"schemaVersion": SCHEMA_VERSION, "approver": approver, "dir": None, "folder": None, "id": None, "level": None,
            "steps": [step_row(s) for s in STEPS], "next": None,
            "approve": {"label": DESIGN_LABEL, "script": "scripts/design.py", "args": ["approve", "--role", "all"],
                        "commitFile": "design-record.json"},
            "branches": [], "branchRoles": {}, **static_facts()}


def approve_problem(root, st, given=None):
    """Why `design.py approve --role all` would refuse right now, or None. design.py's own checks run, in its order.

    The approver is the host's --approver when given, else `git config user.name` of the project, which is
    who design.py approve uses when no --name is given."""
    if not st["committed"]:
        return f"commit {st['design']} first"
    try:
        problem = design.approval_problem(st)
        if problem:
            return problem.replace("design: ", "", 1)
        name, held = design.approver(root, st, given)
    except design.Refuse as e:
        return str(e).replace("design: ", "", 1)
    who = f"approver {name}" if given else f"git user.name {name}"
    if not held:
        return f"{who} holds none of the roles this level needs ({', '.join(st['required'])}) in REVIEW.md"
    if not any(r in st["missing"] for r in held):
        return f"{who} has no role left to approve as"
    return None


def role_note(root, st, given):
    """For an approver the host named: which missing roles that name can approve and which need someone else."""
    try:
        name, held = design.approver(root, st, given)
    except design.Refuse:
        return ""
    mine = [r for r in st["missing"] if r in held]
    other = [r for r in st["missing"] if r not in held]
    parts = []
    if mine:
        parts.append(f"{name} can approve as {', '.join(mine)}")
    if other:
        parts.append(f"{', '.join(other)} need{'s' if len(other) == 1 else ''} someone else")
    return "; ".join(parts)


def status(root, arg, id_override=None, approver=None):
    folder, rel = factory.folder_of(root, arg)
    intent_path = os.path.join(root, rel, "intent.md")
    intent = read(intent_path)
    # The intent's own id the way execute-gate.py reads it; a well-formed --id only fills in when there is none.
    cid = None
    if intent is not None:
        cid = gate.change_id(intent_path) or (id_override if id_override and gate.ID_RE.match(id_override) else None)
    plan_rel = f"{rel}/plan.md"
    plan = read(os.path.join(root, plan_rel))
    value = gate.plan_value(plan) if plan is not None else None
    unclean = gate.plan_unclean(root, plan_rel) if plan is not None else None  # once; the gate's own check
    built = plan is not None and (value == "implemented" or bool(gate.build_commit(plan)))
    level, level_why = None, []
    if intent is not None:
        tip, _ = factory.default_tip(root)
        res = factory.level_for(root, tip, rel)
        level, level_why = res["level"], res["reasons"]
    dup = [ids.duplicate_line(s, f).replace("ids: ", "", 1) for s, f in (ids.duplicates(root) if cid else []) if s == cid]
    stuck = set()      # steps written but missing something only the step itself can supply
    pending = set()    # steps written and waiting for an approval or a commit
    approvals = {}     # step key -> the approve entry a person may use for it

    plan_approve = {"label": APPROVE_LABEL, "script": "scripts/sdlc-status.py", "args": ["approve-plan", rel] + (["--approver", approver] if approver else []), "commitFile": plan_rel}
    if intent is None:
        why = f"{rel}/intent.md does not exist"
        rows = [step_row(s, "blocked", why) for s in STEPS]
    else:
        dstate = None
        # "Named" is the gate's own test, so a quoted-empty design: line counts exactly as it does there.
        if level == 1 and not gate.names_design(intent_path):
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
        if design_row["state"] == "done":
            problem = approve_problem(root, dstate, approver)
            if approver and dstate["design"] and dstate["committed"]:
                note = role_note(root, dstate, approver)
                if note and note not in design_row["reason"]:
                    design_row["reason"] += f"; {note}"
            if problem:
                # What is missing, said once: design.py's own reasons usually name it already.
                if problem.split(";")[0] not in design_row["reason"]:
                    design_row["reason"] += f"; {problem}"
                stuck.add("design")
            else:
                pending.add("design")
                approvals["design"] = {"label": DESIGN_LABEL, "script": "scripts/design.py",
                                       "args": ["--repo", ".", "approve", rel, "--role", "all"] + (["--name", approver] if approver else []), "commitFile": f"{rel}/{design.RECORD}"}
        if plan is None:
            plan_row = step_row(STEPS[1])
        elif value == "rejected":
            plan_row = step_row(STEPS[1], "blocked", "plan.md was rejected")
        elif built:
            plan_row = step_row(STEPS[1], "done", "plan.md is already built")
        elif value == "approved" and not unclean:
            plan_row = step_row(STEPS[1], "approved")
        elif value == "approved":
            plan_row = step_row(STEPS[1], "done", unclean)
            pending.add("plan")
        else:
            plan_row = step_row(STEPS[1], "done", f"plan.md Status is {value}, not approved")
            pending.add("plan")
            if value == "draft":
                approvals["plan"] = plan_approve
        if plan is None:
            build_row = step_row(STEPS[2], "blocked", "there is no plan.md to build")
        elif built:
            build_row = step_row(STEPS[2], "done")
        else:
            why = unclean or gate.plan_text_problem(plan_rel, plan) or (dup[0] if dup else "")
            if not why and not design_ok:
                why = "the design is not ready to build: " + (design_row["reason"] or design_row["state"])
            build_row = step_row(STEPS[2], "blocked", why) if why else step_row(STEPS[2])
        rows = [design_row, plan_row, build_row]

    def person(r):
        """True when a person must act before the step after r can run."""
        key = r["key"]
        if key == "design":
            return True
        if key == "plan":
            if r["state"] == "blocked":
                return True
            if r["state"] == "done" and key in pending:
                return value != "approved" and (value != "draft" or (level or 1) > 1)
            return False
        return False

    # The current step is the earliest one that is not finished. Approval is only ever offered for it.
    nxt = None
    approve = None
    current = next((r for r in rows if not (r["state"] in ("approved", "skipped") or (r["state"] == "done" and r["key"] not in pending and r["key"] not in stuck))), None)
    if current is not None and current["key"] in pending:
        approve = approvals.get(current["key"])
        # The step is written and waits for approval or a commit: the next one that still has to run follows it.
        later = next((r for r in rows[rows.index(current) + 1:] if r["state"] in ("todo", "blocked")), None)
        if later is not None:
            nxt = {"key": later["key"], "command": command(later["key"], rel), "needsPerson": person(current),
                   "blocked": later["reason"] or f"the {current['key']} is not approved yet"}
    elif current is not None:
        nxt = {"key": current["key"], "command": command(current["key"], rel), "needsPerson": person(current),
               "blocked": current["reason"] if current["state"] == "blocked" else None}
    return {"schemaVersion": SCHEMA_VERSION, "approver": used_approver(root, approver), "dir": rel, "folder": folder, "id": cid, "level": level,
            "levelReasons": level_why, "steps": rows, "next": nxt, "approve": approve,
            "branches": branches(folder, cid), "branchRoles": branch_roles(folder, cid), **static_facts()}


def approve_plan(root, arg, approver):
    folder, rel = factory.folder_of(root, arg)
    approver = check_approver(approver)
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
        except (subprocess.SubprocessError, OSError) as e:
            print(f"sdlc-status: could not run a check: {e.__class__.__name__}: {e}", file=sys.stderr)
            return 2
        return 0
    p = argparse.ArgumentParser(prog="sdlc-status.py", description=__doc__.split("\n")[0])
    p.add_argument("--repo", help="a path inside the repo (default: the current directory)")
    p.add_argument("--json", action="store_true", help="accepted for clarity; the output is always JSON")
    p.add_argument("--id", help="the change id, when the intent has none yet")
    p.add_argument("--approver", help="the name the host will approve as; the approval checks use it instead of git user.name")
    p.add_argument("dir", nargs="?", help="the change folder, intent/<folder>")
    a = p.parse_args(argv)
    try:
        approver = check_approver(a.approver)
        root = factory.repo_root(a.repo)
        print(json.dumps(status(root, a.dir, a.id, approver) if a.dir else describe(used_approver(root, approver))))
    except (Refuse, factory.Refuse) as e:
        print(str(e), file=sys.stderr)
        return 2
    except (subprocess.SubprocessError, OSError) as e:
        print(f"sdlc-status: could not run a check: {e.__class__.__name__}: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
