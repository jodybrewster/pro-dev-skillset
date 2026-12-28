#!/usr/bin/env python3
"""Docs drift check: mechanical checks that the docs still match the code.

Copied into a repo by /pro-quality:docs-drift (usually as scripts/docs-drift-check.py) so CI
can run it without the plugin. Standard library only. It reads `docsDrift.checks` from
.claude/pro-dev.json and changes nothing except in `generated`, which runs the repo's own
command and so runs only with --generated.

  python3 scripts/docs-drift-check.py [--root DIR] [--only env,routes,paths,scripts,generated] [--generated]

Exit 0 clean, 1 findings, 2 could not run (bad config). Every finding is one line:
  <file>:<line>: <check>: <what is wrong>

Checks (each takes a list of entries; globs are from the repo root, `**` crosses folders):

  env        {"code": ["apps/web/lib/env.ts"], "example": ".env.example",
              "pattern": "<regex with one group, default process.env.NAME and env.NAME>",
              "ignore": ["NODE_ENV"], "stale": false}
             Every setting name the code files read must appear in the example file.
             With "stale": true a name in the example file that no code file reads is a finding too.
  routes     {"style": "next-app", "root": "apps/web/app", "only": "/api", "docs": ["docs/api.md"], "ignore": []}
             {"style": "next-pages", "root": "pages", "only": "/api", "docs": [...]}
             {"style": "regex", "files": ["src/routes/**/*.py"], "pattern": "@app.route\\(\\"([^\\"]+)\\"", "docs": [...]}
             Every route in the code must appear in a doc. Dynamic parts ([id], :id, {id}, <id>)
             match each other. With "stale": true a doc path under "only" that no route has is a finding.
  paths      {"docs": ["README.md", "docs/**/*.md"], "ignore": ["docs/archive/**"]}
             A relative link, or an inline-code path whose first folder exists, must point at a file.
             Fenced code blocks, URLs, globs, absolute paths and bare file names are skipped.
  scripts    {"docs": [...], "ignore": ["legacy-script"]}
             Every `npm run <name>` (also pnpm, yarn, bun) in a doc names a script in some package.json.
  generated  {"command": "npm run docs:api", "paths": ["docs/api/"]}
             Runs the command (only with --generated) and fails when the paths then differ from git.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys

sys.dont_write_bytecode = True

CONFIG = os.path.join(".claude", "pro-dev.json")
SKIP_DIRS = {".git", "node_modules", ".venv", "venv", "__pycache__", "dist", "build", ".next", ".turbo", "vendor"}
MAX_FILE = 2_000_000


class BadConfig(Exception):
    pass


def glob_re(pattern: str) -> re.Pattern:
    p = pattern.replace("\\", "/").lstrip("/")
    if p.startswith("./"):
        p = p[2:]
    out, i = "", 0
    while i < len(p):
        if p.startswith("**/", i):
            out += "(?:.*/)?"; i += 3
        elif p.startswith("**", i):
            out += ".*"; i += 2
        elif p[i] == "*":
            out += "[^/]*"; i += 1
        elif p[i] == "?":
            out += "[^/]"; i += 1
        else:
            out += re.escape(p[i]); i += 1
    if p.endswith("/"):
        out += ".*"
    return re.compile(out + r"\Z")


def as_list(value, what: str) -> list[str]:
    if isinstance(value, str):
        value = [value]
    if not isinstance(value, list) or not value or not all(isinstance(v, str) and v for v in value):
        raise BadConfig(f"{what} must be a string or a non-empty list of strings")
    return value


class Repo:
    def __init__(self, root: str):
        self.root = os.path.abspath(root)
        self.files: list[str] = []
        for dirpath, dirs, names in os.walk(self.root):
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
            for n in names:
                self.files.append(os.path.relpath(os.path.join(dirpath, n), self.root).replace(os.sep, "/"))
        self.files.sort()

    def match(self, globs: list[str]) -> list[str]:
        res = [glob_re(g) for g in globs]
        return [f for f in self.files if any(r.match(f) for r in res)]

    def read(self, rel: str) -> str:
        path = os.path.join(self.root, rel)
        try:
            if os.path.getsize(path) > MAX_FILE:
                return ""
            with open(path, encoding="utf-8", errors="replace") as fh:
                return fh.read()
        except OSError:
            return ""

    def exists(self, rel: str) -> bool:
        return os.path.exists(os.path.join(self.root, rel))


def line_of(text: str, index: int) -> int:
    return text.count("\n", 0, index) + 1


# ---------------------------------------------------------------------------
# env
# ---------------------------------------------------------------------------

ENV_DEFAULT = re.compile(r"\b(?:process\.env|import\.meta\.env|os\.environ|env)(?:\.|\[['\"])([A-Z][A-Z0-9_]{2,})\b")
ENV_EXAMPLE_NAME = re.compile(r"^\s*(?:#\s*)?(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=", re.MULTILINE)


def check_env(repo: Repo, entry: dict):
    code = repo.match(as_list(entry.get("code"), "env.code"))
    example = entry.get("example")
    if not isinstance(example, str) or not repo.exists(example):
        raise BadConfig(f"env.example {example!r} does not exist")
    try:
        pattern = re.compile(entry["pattern"]) if entry.get("pattern") else ENV_DEFAULT
    except re.error as e:
        raise BadConfig(f"env.pattern is not a valid regex: {e}")
    ignore = set(entry.get("ignore") or [])
    text = repo.read(example)
    documented = {m.group(1) for m in ENV_EXAMPLE_NAME.finditer(text)}
    used: dict[str, tuple[str, int]] = {}
    for f in code:
        body = repo.read(f)
        for m in pattern.finditer(body):
            name = m.group(1)
            if name not in ignore:
                used.setdefault(name, (f, line_of(body, m.start())))
    for name, (f, ln) in sorted(used.items()):
        if name not in documented:
            yield f, ln, f"{name} is read by the code but missing from {example}"
    if entry.get("stale"):
        for m in ENV_EXAMPLE_NAME.finditer(text):
            name = m.group(1)
            if name not in used and name not in ignore:
                yield example, line_of(text, m.start()), f"{name} is in {example} but no listed code file reads it"


# ---------------------------------------------------------------------------
# routes
# ---------------------------------------------------------------------------

DYNAMIC = re.compile(r"^(?:\[\.{0,3}[^\]]+\]|:[\w-]+|\{[^}]+\}|<[^>]+>|\*)$")
DOC_PATH = re.compile(r"(?<![\w/.\-:])/[\w\-.\[\]:{}<>*~@]+(?:/[\w\-.\[\]:{}<>*~@]*)*")


def norm_route(route: str) -> str:
    route = route.split("?")[0].split("#")[0].rstrip("/.,;)")
    parts = [("*" if DYNAMIC.match(p) else p) for p in route.split("/")]
    out = "/".join(parts)
    return out or "/"


def code_routes(repo: Repo, entry: dict):
    style = entry.get("style")
    if style in ("next-app", "next-pages"):
        root = (entry.get("root") or "").strip("/")
        if not root:
            raise BadConfig(f"routes.root is needed for style {style}")
        for f in repo.files:
            if not f.startswith(root + "/"):
                continue
            rel = f[len(root) + 1:]
            if style == "next-app":
                m = re.match(r"^(.*?)/?route\.(?:ts|tsx|js|jsx|mjs)$", rel)
                if not m:
                    continue
                segs = [s for s in m.group(1).split("/") if s and not (s.startswith("(") and s.endswith(")")) and not s.startswith("@")]
            else:
                m = re.match(r"^(.*)\.(?:ts|tsx|js|jsx|mjs)$", rel)
                if not m or os.path.basename(rel).startswith("_"):
                    continue
                segs = [s for s in m.group(1).split("/") if s]
                if segs and segs[-1] == "index":
                    segs.pop()
            yield f, 1, "/" + "/".join(segs)
    elif style == "regex":
        try:
            pattern = re.compile(entry["pattern"])
        except (KeyError, re.error, TypeError) as e:
            raise BadConfig(f"routes.pattern is missing or not a valid regex: {e}")
        for f in repo.match(as_list(entry.get("files"), "routes.files")):
            body = repo.read(f)
            for m in pattern.finditer(body):
                yield f, line_of(body, m.start()), m.group(1)
    else:
        raise BadConfig(f"routes.style must be next-app, next-pages or regex, not {style!r}")


def check_routes(repo: Repo, entry: dict):
    only = (entry.get("only") or "").rstrip("/")
    ignore = [glob_re(g) for g in (entry.get("ignore") or [])]
    docs = repo.match(as_list(entry.get("docs"), "routes.docs"))
    if not docs:
        raise BadConfig("routes.docs matches no file")
    doc_paths: dict[str, tuple[str, int]] = {}
    for d in docs:
        body = repo.read(d)
        for m in DOC_PATH.finditer(body):
            doc_paths.setdefault(norm_route(m.group(0)), (d, line_of(body, m.start())))
    seen = set()
    for f, ln, route in code_routes(repo, entry):
        if only and not (route == only or route.startswith(only + "/")):
            continue
        if any(g.match(route.lstrip("/")) for g in ignore):
            continue
        n = norm_route(route)
        seen.add(n)
        if n not in doc_paths:
            yield f, ln, f"route {route} is not in {' or '.join(docs)}"
    if entry.get("stale"):
        for n, (d, ln) in sorted(doc_paths.items()):
            if only and (n == only or n.startswith(only + "/")) and n not in seen:
                yield d, ln, f"{n} is documented but no route in the code has it"


# ---------------------------------------------------------------------------
# paths
# ---------------------------------------------------------------------------

FENCE = re.compile(r"^(\s*)(```|~~~)")
INLINE = re.compile(r"(?<!`)`([^`\n]+)`(?!`)")
LINK = re.compile(r"(?<!!)\[[^\]\n]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)|!\[[^\]\n]*\]\(([^)\s]+)\)")


def prose_lines(text: str):
    """(line number, line) outside fenced code blocks."""
    fence = ""
    for i, line in enumerate(text.split("\n"), 1):
        m = FENCE.match(line)
        if m:
            if not fence:
                fence = m.group(2)
            elif m.group(2) == fence:
                fence = ""
            continue
        if not fence:
            yield i, line


def doc_dirs(repo: Repo, doc: str, first: str) -> bool:
    return repo.exists(first) or repo.exists(os.path.join(os.path.dirname(doc), first).replace(os.sep, "/"))


def check_paths(repo: Repo, entry: dict):
    ignore = [glob_re(g) for g in (entry.get("ignore") or [])]
    for doc in repo.match(as_list(entry.get("docs"), "paths.docs")):
        if any(g.match(doc) for g in ignore):
            continue
        base = os.path.dirname(doc)
        for ln, line in prose_lines(repo.read(doc)):
            for m in LINK.finditer(line):
                target = m.group(1) or m.group(2)
                if re.match(r"^(?:[a-z][a-z0-9+.-]*:|#|/|<)", target, re.I):
                    continue
                target = re.split(r"[#?]", target)[0]
                if not target or any(c in target for c in "*{}$"):
                    continue
                full = os.path.normpath(os.path.join(base, target)).replace(os.sep, "/")
                if not repo.exists(full) and not any(g.match(full) for g in ignore):
                    yield doc, ln, f"link target {target} does not exist"
            for m in INLINE.finditer(line):
                tok = m.group(1).strip()
                if " " in tok or "/" not in tok or re.match(r"^(?:[a-z][a-z0-9+.-]*:|/|~|\.\.?$)", tok, re.I):
                    continue
                if any(c in tok for c in "*?<>{}$|=@,;()[]"):
                    continue
                tok = re.sub(r":\d+(?::\d+)?$", "", tok).rstrip("/")
                tok = tok[2:] if tok.startswith("./") else tok
                first = tok.split("/")[0]
                if first in ("..", "") or not doc_dirs(repo, doc, first):
                    continue  # first folder unknown: likely an example, not a repo path
                if repo.exists(tok) or repo.exists(os.path.normpath(os.path.join(base, tok)).replace(os.sep, "/")):
                    continue
                if any(g.match(tok) for g in ignore):
                    continue
                yield doc, ln, f"path {tok} does not exist"


# ---------------------------------------------------------------------------
# scripts
# ---------------------------------------------------------------------------

RUN = re.compile(r"\b(?:npm|pnpm|yarn|bun)\s+run\s+((?:-{1,2}[\w-]+(?:[= ](?!-)[\w@./:-]+)?\s+)*)([A-Za-z0-9][\w:.-]*)")


def package_scripts(repo: Repo) -> set[str]:
    names: set[str] = set()
    for f in repo.files:
        if f == "package.json" or f.endswith("/package.json"):
            try:
                data = json.loads(repo.read(f))
            except ValueError:
                continue
            scripts = data.get("scripts") if isinstance(data, dict) else None
            if isinstance(scripts, dict):
                names.update(scripts)
    return names


def check_scripts(repo: Repo, entry: dict):
    have = package_scripts(repo)
    if not have:
        raise BadConfig("scripts check: no package.json with scripts found")
    ignore = set(entry.get("ignore") or [])
    for doc in repo.match(as_list(entry.get("docs"), "scripts.docs")):
        for ln, line in enumerate(repo.read(doc).split("\n"), 1):
            for m in RUN.finditer(line):
                name = m.group(2)
                if name not in have and name not in ignore:
                    yield doc, ln, f"`npm run {name}` is documented but no package.json has a script {name}"


# ---------------------------------------------------------------------------
# generated
# ---------------------------------------------------------------------------


def git_status(repo: Repo, paths: list[str]) -> str:
    r = subprocess.run(["git", "-C", repo.root, "status", "--porcelain", "--", *paths],
                       capture_output=True, text=True, errors="replace", timeout=60)
    if r.returncode != 0:
        raise BadConfig("git status failed: is this a git repository?")
    return r.stdout


def check_generated(repo: Repo, entry: dict):
    command = entry.get("command")
    paths = as_list(entry.get("paths"), "generated.paths")
    if not isinstance(command, str) or not command:
        raise BadConfig("generated.command is missing")
    before = git_status(repo, paths)
    r = subprocess.run(command, shell=True, cwd=repo.root, capture_output=True, text=True, errors="replace", timeout=600)
    if r.returncode != 0:
        yield paths[0], 1, f"`{command}` failed with exit {r.returncode}: {(r.stderr or r.stdout).strip()[-200:]}"
        return
    after = git_status(repo, paths)
    if after != before:
        yield paths[0], 1, f"generated docs are out of date: run `{command}` and commit the result"


CHECKS = {"env": check_env, "routes": check_routes, "paths": check_paths, "scripts": check_scripts, "generated": check_generated}


def load(repo: Repo) -> dict:
    path = os.path.join(repo.root, CONFIG)
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
    except OSError:
        raise BadConfig(f"{CONFIG} not found")
    except ValueError:
        raise BadConfig(f"{CONFIG} is not valid JSON")
    checks = (data.get("docsDrift") or {}).get("checks") if isinstance(data, dict) else None
    if checks is None:
        return {}
    if not isinstance(checks, dict):
        raise BadConfig("docsDrift.checks must be an object")
    for name, entries in checks.items():
        if name not in CHECKS:
            raise BadConfig(f"docsDrift.checks.{name} is not a known check ({', '.join(CHECKS)})")
        if not isinstance(entries, list) or not all(isinstance(e, dict) for e in entries):
            raise BadConfig(f"docsDrift.checks.{name} must be a list of objects")
    return checks


def main(argv: list[str]) -> int:
    root, only, generated = os.getcwd(), None, "--generated" in argv
    if "--root" in argv:
        i = argv.index("--root")
        root = argv[i + 1] if i + 1 < len(argv) else root
    if "--only" in argv:
        i = argv.index("--only")
        only = set((argv[i + 1] if i + 1 < len(argv) else "").split(","))
    repo = Repo(root)
    findings: list[str] = []
    ran = 0
    try:
        checks = load(repo)
        for name, entries in checks.items():
            if only and name not in only:
                continue
            if name == "generated" and not generated:
                print("docs-drift-check: generated check skipped (pass --generated to run the commands)")
                continue
            for entry in entries:
                ran += 1
                for f, ln, msg in CHECKS[name](repo, entry):
                    findings.append(f"{f}:{ln}: {name}: {msg}")
    except BadConfig as e:
        print(f"docs-drift-check: could not run: {e}", file=sys.stderr)
        return 2
    except (subprocess.TimeoutExpired, OSError) as e:
        print(f"docs-drift-check: could not run: {e}", file=sys.stderr)
        return 2
    if not ran:
        print("docs-drift-check: no checks configured under docsDrift.checks, nothing to check")
        return 0
    if findings:
        print("\n".join(findings))
        print(f"docs-drift-check: {len(findings)} finding{'s' if len(findings) != 1 else ''}")
        return 1
    print(f"docs-drift-check: clean ({ran} check{'s' if ran != 1 else ''})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
