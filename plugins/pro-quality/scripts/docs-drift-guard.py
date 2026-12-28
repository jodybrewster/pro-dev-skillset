#!/usr/bin/env python3
"""PreToolUse Bash hook - the docs drift guard.

Before `git push`, `gh pr create` or `az repos pr create`, reads the outgoing commits and
the repo's code-to-docs map. When files matching a code glob changed and none of the
docs mapped to it changed, it names the code paths and the doc to update.

The map is the `docsDrift.map` list in the repo's `.claude/pro-dev.json`:

  {"docsDrift": {"map": [
    {"code": ["apps/web/app/api/**"], "docs": ["docs/architecture/api.md"],
     "exclude": ["**/*.test.ts"]}
  ]}}

`code`, `docs` and `exclude` take a glob or a list of globs, written from the repo root
with forward slashes (`*` stays inside one folder, `**` crosses folders). A repo with no
map is left alone: the guard prints nothing and logs nothing.

The map is read from the merge base and from the tip and both count, so a branch cannot
clear its own rule by deleting it. Mode follows mode.docs-drift, then mode, in
CLAUDE_GUARD_DIR or ~/.claude/hooks (default warn). Warn logs to warn.log, tells the user
and the model and allows. Enforce denies with the findings and both ways to clear them:
change the doc, or put `docs-drift-allow: <reason>` on a line of a commit message in the
range. A run that could not happen allows and says the docs were not checked.

The same rule runs from a shell or CI:
  python3 docs-drift-guard.py --check [--base <ref>] [--worktree]
Exit 0 clean, 1 findings, 2 could not run. The `docs-drift-allow:` line clears it there too.

Read-only: it never edits the repo, makes no network calls and executes nothing taken
from the payload or the map. It writes only to warn.log.
"""
from __future__ import annotations

import importlib.util
import json
import os
import re
import sys

sys.dont_write_bytecode = True

HOOK = "docs-drift"
CONFIG = os.path.join(".claude", "pro-dev.json").replace(os.sep, "/")
MAX_CONFIG = 64 * 1024
MAX_SHOWN = 6

_spec = importlib.util.spec_from_file_location(
    "floor_guard", os.path.join(os.path.dirname(os.path.abspath(__file__)), "floor-guard.py")
)
fg = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fg)  # same plugin, so the git and command parsing is shared, not copied

CouldNotRun = fg.CouldNotRun


class BadMap(Exception):
    pass


# ---------------------------------------------------------------------------
# Globs
# ---------------------------------------------------------------------------


def glob_re(pattern: str) -> re.Pattern:
    """`**/` crosses folders (or none), `**` matches anything, `*` and `?` stay in a folder."""
    p = pattern.replace("\\", "/").lstrip("/")
    if p.startswith("./"):
        p = p[2:]
    out = ""
    i = 0
    while i < len(p):
        if p.startswith("**/", i):
            out += "(?:.*/)?"
            i += 3
        elif p.startswith("**", i):
            out += ".*"
            i += 2
        elif p[i] == "*":
            out += "[^/]*"
            i += 1
        elif p[i] == "?":
            out += "[^/]"
            i += 1
        else:
            out += re.escape(p[i])
            i += 1
    if p.endswith("/"):
        out += ".*"  # a folder name means everything under it
    return re.compile(out + r"\Z")


def _list(value, what: str) -> list[str]:
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, list) or not value or not all(isinstance(v, str) and v.strip() for v in value):
        raise BadMap(f"{what} must be a glob or a non-empty list of globs")
    return [v.strip() for v in value]


def parse_map(text: str) -> list[dict]:
    """The rules in one pro-dev.json. A file with no docsDrift.map has none."""
    try:
        data = json.loads(text)
    except ValueError:
        raise BadMap(f"{CONFIG} is not valid JSON")
    if not isinstance(data, dict) or "docsDrift" not in data:
        return []
    section = data["docsDrift"]
    if not isinstance(section, dict):
        raise BadMap("docsDrift must be an object")
    entries = section.get("map")
    if entries is None:
        return []
    if not isinstance(entries, list):
        raise BadMap("docsDrift.map must be a list")
    rules = []
    for n, e in enumerate(entries, 1):
        if not isinstance(e, dict):
            raise BadMap(f"docsDrift.map entry {n} must be an object")
        rule = {
            "code": _list(e.get("code"), f"docsDrift.map entry {n} code"),
            "docs": _list(e.get("docs"), f"docsDrift.map entry {n} docs"),
            "exclude": _list(e["exclude"], f"docsDrift.map entry {n} exclude") if e.get("exclude") else [],
        }
        rule["code_re"] = [glob_re(g) for g in rule["code"]]
        rule["docs_re"] = [glob_re(g) for g in rule["docs"]]
        rule["exclude_re"] = [glob_re(g) for g in rule["exclude"]]
        rules.append(rule)
    return rules


def key(rule: dict) -> tuple:
    return (tuple(rule["code"]), tuple(rule["docs"]), tuple(rule["exclude"]))


# ---------------------------------------------------------------------------
# One run
# ---------------------------------------------------------------------------

ALLOW_RE = re.compile(r"^[ \t]*docs-drift-allow:[ \t]+(\S.*?)[ \t]*$", re.MULTILINE)


def read_text(path: str) -> str | None:
    try:
        if os.path.islink(path) or os.path.getsize(path) > MAX_CONFIG:
            return None
        with open(path, encoding="utf-8") as fh:
            return fh.read()
    except OSError:
        return None


def analyze(repo: str, kind: str, override: str | None = None, worktree: bool = False, tip: str = "HEAD"):
    """(findings, reasons) or None when the repo has no map. Raises CouldNotRun or BadMap.

    A finding is (docs, code files) for one rule. reasons are the docs-drift-allow lines.
    """
    ok, top = fg.git(repo, "rev-parse", "--show-toplevel")
    if not ok or not top.strip():
        raise CouldNotRun("not inside a git repository")
    top = top.strip()
    local = read_text(os.path.join(top, CONFIG))
    if tip != "HEAD" and not fg.resolves(top, tip):
        raise CouldNotRun(f"the pushed ref {tip} could not be resolved")
    try:
        mb = fg.merge_base(top, kind, override, tip)
    except CouldNotRun:
        if local is None:
            return None  # no map in the work tree and nothing to compare against: not this guard's business
        raise
    ok, old_cfg = fg.git(top, "show", f"{mb}:{CONFIG}")
    ok2, tip_cfg = fg.git(top, "show", f"{tip}:{CONFIG}")
    texts = [t for t in ((old_cfg if ok else None), (tip_cfg if ok2 else None), local if worktree else None) if t]
    rules: dict[tuple, dict] = {}
    for t in texts:
        for r in parse_map(t):
            rules.setdefault(key(r), r)
    if not rules:
        return None

    ok, out = fg.git(top, "diff", "--name-only", "--no-renames", "-z", mb if worktree else f"{mb}..{tip}", "--")
    if not ok:
        raise CouldNotRun("could not read the diff")
    changed = [p for p in out.split("\0") if p]
    if worktree:
        ok, extra = fg.git(top, "ls-files", "--others", "--exclude-standard", "-z")
        changed += [p for p in extra.split("\0") if p and p not in changed] if ok else []

    findings = []
    for r in rules.values():
        code = [p for p in changed
                if any(g.match(p) for g in r["code_re"]) and not any(g.match(p) for g in r["exclude_re"])]
        if not code:
            continue
        if any(g.match(p) for p in changed for g in r["docs_re"]):
            continue
        findings.append((r["docs"], code))

    reasons: list[str] = []
    if findings:
        ok, msgs = fg.git(top, "log", "--format=%B%x00", f"{mb}..{tip}")
        if ok:
            reasons = [x.strip() for x in ALLOW_RE.findall(msgs) if x.strip()]
    return findings, reasons


def render(findings, reasons) -> str:
    lines = []
    for docs, code in findings:
        shown = ", ".join(code[:MAX_SHOWN]) + (f" and {len(code) - MAX_SHOWN} more" if len(code) > MAX_SHOWN else "")
        lines.append(f"  docs-drift  {' or '.join(docs)}  changed code with no doc change: {fg.show(shown)}")
    for reason in reasons[:1]:
        lines.append(f"  docs-drift-allow  {len(findings)} finding{'s' if len(findings) != 1 else ''} allowed  {fg.show(reason)}")
    return "\n".join(lines)


CLEAR = ('To clear them, update the named doc, or add a line "docs-drift-allow: <reason>" to a commit message '
         "in the range when the change needs no doc change.")


# ---------------------------------------------------------------------------
# Hook
# ---------------------------------------------------------------------------


def main_hook() -> int:
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw) if raw.strip() else None
    except Exception:
        payload = None
    if not isinstance(payload, dict):
        return 0  # floor-guard logs a bad payload; one line is enough
    tool_input = payload.get("tool_input")
    command = tool_input.get("command") if isinstance(tool_input, dict) else None
    tool = payload.get("tool_name")
    if not isinstance(command, str) or (tool not in (None, "Bash")) or not fg.PUSH_RE.search(command):
        return 0
    cwd = payload.get("cwd")
    base = cwd if isinstance(cwd, str) and cwd else os.getcwd()
    targets = list(dict.fromkeys(fg.actions(command, base)))

    findings: list = []
    reasons: list[str] = []
    problems: list[str] = []
    for kind, repo, spec in targets:
        if repo is None or (spec and spec[0] == "skip"):
            continue  # floor-guard already says what it could not resolve
        try:
            res = analyze(repo, kind, tip=spec[1] if spec else "HEAD")
        except CouldNotRun as e:
            problems.append(str(e))
            continue
        except BadMap as e:
            problems.append(f"the docs drift map is invalid ({e})")
            continue
        if res:
            findings += [x for x in res[0] if x not in findings]
            reasons += res[1]

    if problems and not findings:
        why = "; ".join(dict.fromkeys(problems))
        if all(p.startswith("the docs drift map") for p in problems):
            fg.log(HOOK, "could-not-run", why, base)
            fg.emit({}, f"[{HOOK}] {why}. The outgoing docs were not checked (allowed).")
        return 0  # git trouble with no map in sight is floor-guard's message, not ours
    if not findings:
        return 0
    if reasons:
        body = render(findings, reasons)
        fg.log(HOOK, "allowed", fg.show(reasons[0]), base)
        fg.emit({}, f"[{HOOK}] docs drift allowed by a docs-drift-allow line in the commit messages:\n{body}", context=False)
        return 0

    body = render(findings, [])
    n = len(findings)
    plural = "s" if n != 1 else ""
    detail = "; ".join(f"{' or '.join(d)} <- {c[0]}" for d, c in findings)
    if fg.mode(HOOK) == "enforce":
        fg.log(HOOK, "deny", detail, base)
        reason = f"[{HOOK}] enforce mode: {n} code change{plural} in the outgoing commits with no doc update, so this command was denied.\n{body}\n{CLEAR}"
        print(json.dumps({"hookSpecificOutput": {
            "hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": reason}}))
        return 0
    fg.log(HOOK, "would-deny", detail, base)
    fg.emit({}, f"[{HOOK}] warn mode: {n} code change{plural} in the outgoing commits with no doc update (allowed, logged to warn.log)\n{body}\n{CLEAR}")
    return 0


# ---------------------------------------------------------------------------
# --check
# ---------------------------------------------------------------------------


def main_check(argv: list[str]) -> int:
    override = None
    if "--base" in argv:
        i = argv.index("--base")
        if i + 1 >= len(argv):
            print("docs-drift-guard: --base needs a ref", file=sys.stderr)
            return 2
        override = argv[i + 1]
    try:
        res = analyze(os.getcwd(), "pr", override, "--worktree" in argv)
    except (CouldNotRun, BadMap) as e:
        print(f"docs-drift-guard: could not check the docs: {e}. Nothing was checked.", file=sys.stderr)
        return 2
    if res is None:
        print("docs-drift-guard: no docsDrift.map in .claude/pro-dev.json, nothing to check")
        return 0
    findings, reasons = res
    if findings and reasons:
        print(f"docs-drift-guard: allowed\n{render(findings, reasons)}")
        return 0
    if findings:
        print(f"docs-drift-guard: {len(findings)} code change{'s' if len(findings) != 1 else ''} with no doc update")
        print(render(findings, []))
        return 1
    print("docs-drift-guard: clean")
    return 0


def main() -> int:
    if "--check" in sys.argv[1:]:
        return main_check(sys.argv[1:])
    try:
        return main_hook()
    except Exception as e:  # never crash the turn
        fg.log(HOOK, "could-not-run", f"internal error: {e}", os.getcwd())
        print(json.dumps({"systemMessage": f"[{HOOK}] could not check the docs: internal error. The outgoing diff was not checked (allowed)."}))
        return 0


if __name__ == "__main__":
    sys.exit(main())
