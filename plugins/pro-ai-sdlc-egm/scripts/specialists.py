#!/usr/bin/env python3
"""Find installed specialist plugins and pick the ones relevant to a design or a diff.

    specialists.py list   [--repo DIR]
    specialists.py select --stage design [--repo DIR] --target FILE [--text TEXT] [--max N]
    specialists.py select --stage review [--repo DIR] --base REF [--head REF] [--since SHA]
                          [--uncommitted] [--text TEXT] [--max N]

A specialist plugin (architecture now, others later) carries a `specialist.json` at its
root: its domain, the paths and keywords that make it relevant, and the agent it offers at
the design and review steps. This loop never depends on one. It asks this script which
installed and enabled specialists fit the change and dispatches `<plugin>:<agent>` for each.

`list` prints every installed, enabled specialist covering the repo. `select` scores them
against the evidence of the stage and names which to dispatch, which to defer past --max,
which are not relevant and which relevant ones from the marketplace catalog are not
installed. Only plugins from the pro-dev-skillset marketplace count.

The review evidence is exactly the change under review. The range is the merge base of --base and
--head up to --head (the same as base...head); --head defaults to HEAD, so a PR or another branch is
reviewed from any checkout. With --since the range is SHA..head instead and SHA must be an ancestor of
the head. With --uncommitted the staged and unstaged changes against HEAD and the untracked files are
added, but only when the head is the checked-out commit (the result says when they were skipped). A
failed git command, a missing ref, a timeout or a design target that cannot be read is reported as
`evidence.status: "unavailable"` with a reason, nothing is selected and the summary says the evidence
was unavailable. That is never the same as "none relevant". The result carries `evidence` for both
stages: status, and for a review the range, the file count and how uncommitted work was treated.

A project or local install counts only when the realpath of its projectPath equals the launch directory
(--repo), the git top level of the repo or, for a linked worktree, the main checkout of the same repository.
Claude Code records the directory it was launched in (in a monorepo, possibly a subfolder) and reads
project settings from it; a sibling subfolder is not covered. A user-scope install counts everywhere. A nested independent repository (its own .git) is its own project: a parent's install does not
reach it and its install does not reach the parent or a sibling. An explicit disable in settings wins.

A specialist's `review.content` rules add a third way to be relevant at review: a rule has an `id`, `paths`
globs, `added` regular expressions and optionally an `enclosing` {opener, match} pair. It trips when a line
the change added to a file whose path matches contains a match. With `enclosing` it trips only inside the
named block: walking up from the line through less indented lines, a line that is not an opener (an if or a
for) lowers the level and the walk goes on. The first one that matches `opener` must also match `match`
(an async def, say). A call under a module-level `if __name__ == "__main__":` is outside every opener.

A specialist may also carry a `discovery` block (intents, negatives, strong phrases, weak terms and
stack globs; see capability_match.py beside this file). When it does, `select` scores the design or
the diff against it as well. A discovery match counts as relevant only when it clears the threshold
with two independent signals in one paragraph and no negative dominates it: two distinct strong
phrases, or one strong phrase and a similarity to an intent. One strong word alone is not enough, as
one keyword alone is not enough. The path and keyword rule above still decides on its own, so a
specialist without the block, or a run where capability_match.py cannot be loaded, behaves exactly as
before.

The catalog of specialists that are not installed comes from PRO_DEV_DISCOVERY_CATALOG, the install
location the host recorded for the marketplace or the checkout this script ships in. The repository
being reviewed is never read as a catalog. Text a plugin supplies is cut to a short length and stripped
of backticks and control characters before it is printed.

Discovery reads `claude plugin list --json` (skipped when PRO_DEV_SPECIALISTS_NO_CLI=1) and
falls back to installed_plugins.json under PRO_DEV_PLUGINS_ROOT (default ~/.claude/plugins),
honouring enabledPlugins in PRO_DEV_CLAUDE_HOME/settings.json (default ~/.claude) and the
repo's .claude/settings.json and .claude/settings.local.json. A settings file that is a symlink is
followed when its target is a regular file owned by the current user. When a settings file exists and
cannot be read, every plugin counts as possibly disabled and none is selected.

Nothing is written or executed beyond `claude plugin list` and read-only git. Standard
library only. Output is JSON on stdout. Exit 0 always, except exit 2 with a one-line stderr
message on bad arguments.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import unicodedata
import shutil
import stat
import subprocess
import sys

MARKET = "pro-dev-skillset"
SCHEMA = 1
MAX_BYTES = 262144
NAME_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]*")


class Args(Exception):
    pass


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Args(message)


# ---------- repo and files ----------

def sh(cmd, cwd, timeout=30):
    return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout,
                          stdin=subprocess.DEVNULL, encoding="utf-8", errors="replace")


def find_repo(explicit):
    if explicit:
        return os.path.realpath(explicit)
    try:
        out = sh(["git", "rev-parse", "--show-toplevel"], os.getcwd(), 10)
        if out.returncode == 0 and out.stdout.strip():
            return os.path.realpath(out.stdout.strip())
    except (OSError, subprocess.SubprocessError):
        pass
    return os.path.realpath(os.getcwd())


def project_roots(repo):
    """The real paths that count as this project: the launch directory itself, the git top level and, for a
    linked worktree, the main checkout of the same repository. A directory that is not in a repository is its
    own root.

    Claude Code records a project path and reads project settings for the directory it was launched in, which
    in a monorepo can be a subfolder of the top level, so that folder is a root too. A sibling folder is not.
    A nested independent project (its own .git) has its own top level, so neither a parent's install nor a
    sibling's matches it. The main checkout is the parent of the git common directory when that directory is
    named .git; a submodule or a separate git dir has no main checkout of its own."""
    launch = os.path.realpath(repo)
    top = launch
    try:
        r = sh(["git", "rev-parse", "--show-toplevel"], repo, 10)
        if r.returncode == 0 and r.stdout.strip():
            top = os.path.realpath(r.stdout.strip())
    except (OSError, subprocess.SubprocessError):
        pass
    roots = [launch] if top == launch else [launch, top]
    try:
        r = sh(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], repo, 10)
        common = r.stdout.strip() if r.returncode == 0 else ""
        if common and os.path.basename(os.path.normpath(common)) == ".git":
            main = os.path.realpath(os.path.dirname(os.path.normpath(common)))
            if main not in roots:
                roots.append(main)
    except (OSError, subprocess.SubprocessError):
        pass
    return roots


WORK_ROOTS = None


def safe_env_path(name):
    """An env override resolved with realpath, or None when unset or when it resolves inside the repo
    being worked on (its top level or its main checkout): a cloned repo's project settings can set env, so
    it cannot choose what is trusted."""
    raw = os.environ.get(name)
    if not raw:
        return None
    real = os.path.realpath(raw)
    roots = WORK_ROOTS or project_roots(os.getcwd())
    if any(is_under(real, r) for r in roots):
        return None
    return real


def read_text(path, limit=MAX_BYTES):
    """Text of a regular file that is not a symlink, else None. Capped at limit bytes."""
    try:
        if not stat.S_ISREG(os.lstat(path).st_mode):
            return None
        with open(path, "rb") as fh:
            return fh.read(limit).decode("utf-8", "replace")
    except OSError:
        return None


def read_json(path):
    text = read_text(path, 4 * MAX_BYTES)
    if text is None:
        return None
    try:
        return json.loads(text)
    except ValueError:
        return None


def _unsafe_char(ch):
    return ch == "`" or unicodedata.category(ch) in ("Cc", "Cf", "Co", "Cs", "Zl", "Zp")


def clean(value, cap):
    """One line of plain text: no backticks, newlines or control characters, at most cap characters."""
    text = "".join(" " if _unsafe_char(c) else c for c in (value if isinstance(value, str) else ""))
    return " ".join(text.split())[:cap].rstrip()


def read_user_json(path):
    """(data, ok) for a settings file the person owns. A symlink is followed when its target is a regular
    file owned by the current user. A missing file is (None, True); one that exists and cannot be used is
    (None, False)."""
    if not os.path.lexists(path):
        return None, True
    try:
        with open(path, "rb") as fh:
            st = os.fstat(fh.fileno())
            uid = os.getuid() if hasattr(os, "getuid") else None
            if not stat.S_ISREG(st.st_mode) or (uid is not None and st.st_uid != uid):
                return None, False
            data = json.loads(fh.read(4 * MAX_BYTES).decode("utf-8", "replace"))
    except (OSError, ValueError):
        return None, False
    return (data, True) if isinstance(data, dict) else (None, False)


def is_under(path, ancestor):
    return path == ancestor or path.startswith(ancestor.rstrip(os.sep) + os.sep)


def covers(entry, roots):
    """True when an install record counts in this project.

    A user-scope record counts everywhere. A project or local record counts only when the realpath of its
    projectPath is the launch directory, the git top level or the main checkout of the same repository. A parent's install does
    not reach a nested independent repository and a child's install does not reach its parent or a sibling."""
    scope = entry.get("scope")
    if scope == "user":
        return True
    if scope not in ("project", "local"):
        return False
    pp = entry.get("projectPath")
    if not isinstance(pp, str) or not pp:
        return False
    return os.path.realpath(pp) in roots


# ---------- discovery ----------

def plugins_root():
    return safe_env_path("PRO_DEV_PLUGINS_ROOT") or os.path.join(os.path.expanduser("~"), ".claude", "plugins")


def claude_home():
    return safe_env_path("PRO_DEV_CLAUDE_HOME") or os.path.join(os.path.expanduser("~"), ".claude")


def cli_installs(repo):
    if os.environ.get("PRO_DEV_SPECIALISTS_NO_CLI") == "1":
        return None
    exe = shutil.which("claude")
    if not exe:
        return None
    try:
        res = sh([exe, "plugin", "list", "--json"], repo, 20)
        if res.returncode != 0:
            return None
        data = json.loads(res.stdout)
    except (OSError, ValueError, subprocess.SubprocessError):
        return None
    if not isinstance(data, list):
        return None
    return [d for d in data if isinstance(d, dict) and isinstance(d.get("id"), str)]


SETTINGS_BAD = []


def settings_disabled(repo, key):
    """True when the merged enabledPlugins says false for key (user, project, local; later wins).

    Also True when a settings file exists and cannot be read: the plugin may be switched off there."""
    # roots run from the launch directory outward; read them the other way so the nearest settings win
    bases = list(reversed(list(dict.fromkeys(WORK_ROOTS or project_roots(repo)))))
    paths = [os.path.join(claude_home(), "settings.json")]
    paths += [os.path.join(b, ".claude", "settings.json") for b in bases]
    paths += [os.path.join(b, ".claude", "settings.local.json") for b in bases]
    value = None
    for p in paths:
        data, ok = read_user_json(p)
        if not ok:
            SETTINGS_BAD.append(p)
            return True
        ep = data.get("enabledPlugins") if isinstance(data, dict) else None
        if isinstance(ep, dict) and isinstance(ep.get(key), bool):
            value = ep[key]
    return value is False


def json_installs(repo):
    data = read_json(os.path.join(plugins_root(), "installed_plugins.json"))
    plugins = data.get("plugins") if isinstance(data, dict) else None
    if not isinstance(plugins, dict):
        return None
    out = []
    for key, recs in plugins.items():
        if not isinstance(recs, list):
            continue
        for r in recs:
            if isinstance(r, dict):
                e = dict(r)
                e["id"] = key
                e["enabled"] = not settings_disabled(repo, key)
                out.append(e)
    return out


def discover(repo):
    """(source, [(plugin name, root)]) for enabled pro-dev-skillset installs covering the repo."""
    rows = cli_installs(repo)
    source = "claude-plugin-list"
    if rows is None:
        rows = json_installs(repo)
        source = "installed-json"
    if rows is None:
        return "none", []
    roots = list(dict.fromkeys(WORK_ROOTS or project_roots(repo)))
    found, seen = [], set()
    for e in rows:
        name, _, mkt = e["id"].partition("@")
        ip = e.get("installPath")
        if mkt != MARKET or not NAME_RE.fullmatch(name) or e.get("enabled") is False or name in seen:
            continue
        if not isinstance(ip, str) or not ip or not covers(e, roots):
            continue
        seen.add(name)
        found.append((name, os.path.realpath(ip)))
    return source, found


# ---------- specialist.json ----------

def str_list(v):
    return isinstance(v, list) and all(isinstance(x, str) and x.strip() for x in v)


def load_specialist(root):
    """(spec, None) for a valid specialist.json at root, (None, reason) for a bad one, (None, None) for none."""
    path = os.path.join(root, "specialist.json")
    if not os.path.lexists(path):
        return None, None
    text = read_text(path)
    if text is None:
        return None, "specialist.json is not a regular file"
    try:
        d = json.loads(text)
    except ValueError:
        return None, "specialist.json is not valid JSON"
    if not isinstance(d, dict):
        return None, "specialist.json is not an object"
    if d.get("schemaVersion") != SCHEMA:
        return None, "schemaVersion must be 1"
    for k in ("domain", "label", "covers"):
        if not isinstance(d.get(k), str) or not d[k].strip():
            return None, "%s must be a non-empty string" % k
    t = d.get("triggers")
    if not isinstance(t, dict):
        return None, "triggers must be an object"
    paths, kws = t.get("paths", []), t.get("keywords", [])
    if not str_list(paths) or not str_list(kws):
        return None, "triggers.paths and triggers.keywords must be lists of strings"
    if not paths and not kws:
        return None, "triggers has no paths and no keywords"
    agents, content = {}, []
    for stage in ("design", "review"):
        s = d.get(stage)
        if s is None:
            agents[stage] = None
            continue
        a = s.get("agent") if isinstance(s, dict) else None
        if not isinstance(a, str) or not NAME_RE.fullmatch(a):
            return None, "%s.agent must be an agent name" % stage
        if not os.path.isfile(os.path.join(root, "agents", a + ".md")):
            return None, "%s.agent %s has no agents/%s.md" % (stage, a, a)
        agents[stage] = a
        if stage == "review":
            content, why = parse_content(s.get("content"))
            if why:
                return None, why
    return {"domain": clean(d["domain"], 80) or "specialist", "label": clean(d["label"], 80) or "Specialist",
            "covers": clean(d["covers"], 200), "paths": [c for c in (clean(x, 120) for x in paths) if c],
            "keywords": [c for c in (clean(x, 60) for x in kws) if c], "design": agents["design"],
            "review": agents["review"], "content": content}, None


MAX_RULES = 20
MAX_PATTERN = 300


def _regex(v, what):
    if not isinstance(v, str) or not v.strip() or len(v) > MAX_PATTERN:
        return None, "%s must be a regular expression of at most %d characters" % (what, MAX_PATTERN)
    try:
        return re.compile(v), None
    except re.error:
        return None, "%s is not a valid regular expression" % what


def parse_content(rules):
    """(rules, None) for a valid review.content list (or none), (None, reason) for a bad one.

    A rule is {id, paths, added, enclosing?, reason?}. It fires when a line the change added to a file whose
    path matches one of `paths` matches one of the `added` expressions. With `enclosing` {opener, match} the
    first opener line met walking up through less indented lines of that file must also match `match`,
    so a call counts only inside the block the rule names (an async def, for one)."""
    if rules is None:
        return [], None
    if not isinstance(rules, list) or len(rules) > MAX_RULES:
        return None, "review.content must be a list of at most %d rules" % MAX_RULES
    out = []
    for i, r in enumerate(rules):
        where = "review.content[%d]" % i
        if not isinstance(r, dict):
            return None, "%s must be an object" % where
        rid = r.get("id")
        if not isinstance(rid, str) or not NAME_RE.fullmatch(rid):
            return None, "%s.id must be a plain name" % where
        paths, added = r.get("paths"), r.get("added")
        if not str_list(paths) or not paths or not str_list(added) or not added:
            return None, "%s.paths and %s.added must be non-empty lists of strings" % (where, where)
        pats = []
        for a in added:
            c, why = _regex(a, where + ".added")
            if why:
                return None, why
            pats.append(c)
        enc = r.get("enclosing")
        if enc is not None:
            if not isinstance(enc, dict):
                return None, "%s.enclosing must be an object" % where
            opener, why = _regex(enc.get("opener"), where + ".enclosing.opener")
            if why:
                return None, why
            match, why = _regex(enc.get("match"), where + ".enclosing.match")
            if why:
                return None, why
            enc = (opener, match)
        out.append({"id": rid, "paths": [clean(x, 120) for x in paths], "added": pats, "enclosing": enc,
                    "reason": clean(r.get("reason"), 120)})
    return out, None


def installed_specialists(found):
    ok, invalid = [], []
    for name, root in found:
        spec, why = load_specialist(root)
        if spec:
            spec.update(plugin=name, root=root)
            ok.append(spec)
        elif why:
            invalid.append({"plugin": name, "reason": why})
    ok.sort(key=lambda s: s["plugin"])
    return ok, invalid


def is_catalog(base):
    mp = read_json(os.path.join(base, ".claude-plugin", "marketplace.json"))
    return isinstance(mp, dict) and mp.get("name") == MARKET and os.path.isdir(os.path.join(base, "plugins"))


def catalog_base():
    """The marketplace checkout to read the catalog from, or None.

    PRO_DEV_DISCOVERY_CATALOG (the only one tried when it is set), then the install location the host
    recorded for the marketplace, then the checkout this script ships in. The repository under review
    is never a catalog."""
    if os.environ.get("PRO_DEV_DISCOVERY_CATALOG"):
        env = safe_env_path("PRO_DEV_DISCOVERY_CATALOG")
        if env:
            return env if is_catalog(env) else None
    km = read_json(os.path.join(plugins_root(), "known_marketplaces.json"))
    ent = km.get(MARKET) if isinstance(km, dict) else None
    loc = ent.get("installLocation") if isinstance(ent, dict) else None
    if isinstance(loc, str) and loc and os.path.isdir(os.path.join(loc, "plugins")):
        return loc
    here = os.path.dirname(os.path.abspath(__file__))
    near = os.path.normpath(os.path.join(here, "..", "..", ".."))
    return near if is_catalog(near) else None


def catalog_specialists(repo):
    """(specs, found): every valid specialist.json in the pro-dev-skillset catalog."""
    base = catalog_base()
    if not base:
        return [], False
    specs = []
    pdir = os.path.join(base, "plugins")
    try:
        names = sorted(os.listdir(pdir))
    except OSError:
        return [], False
    for n in names:
        if not NAME_RE.fullmatch(n):
            continue
        root = os.path.join(pdir, n)
        if os.path.isdir(root) and not os.path.islink(root):
            spec, _ = load_specialist(root)
            if spec:
                spec.update(plugin=n, root=root)
                specs.append(spec)
    return specs, True


# ---------- discovery block (optional, shared with pro-core) ----------

DISCOVERY_RELEVANT = 0.6
_CM = []


def capability_match():
    """The sibling capability_match module, or None when it cannot be loaded."""
    if not _CM:
        mod = None
        try:
            path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "capability_match.py")
            spec = importlib.util.spec_from_file_location("pro_dev_capability_match", path)
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
        except Exception:
            mod = None
        _CM.append(mod)
    return _CM[0]


def discovery_context(specs):
    """{"cm", "prepared", "cands"} for the specs that carry a discovery block, else None."""
    cm = capability_match()
    if cm is None:
        return None
    try:
        cands = {}
        for s in specs:
            c = cm.load_candidate(s["root"], s["plugin"])
            if c:
                cands[s["plugin"]] = c
        if not cands:
            return None
        return {"cm": cm, "prepared": cm.prepare(list(cands.values())), "cands": cands}
    except Exception:
        return None


# ---------- matching ----------

def glob_re(pat):
    pat = pat.replace("\\", "/")
    i, out, n = 0, "", len(pat)
    while i < n:
        c = pat[i]
        if c == "*":
            if pat[i:i + 3] == "**/":
                out += "(?:.*/)?"
                i += 3
                continue
            if pat[i:i + 2] == "**":
                out += ".*"
                i += 2
                continue
            out += "[^/]*"
        elif c == "?":
            out += "[^/]"
        elif c == "{":
            j = pat.find("}", i)
            if j == -1:
                out += re.escape(c)
            else:
                out += "(?:" + "|".join(re.escape(x) for x in pat[i + 1:j].split(",")) + ")"
                i = j
        else:
            out += re.escape(c)
        i += 1
    return re.compile("^" + out + "$")


def kw_re(kw):
    words = [re.escape(w) for w in kw.split()]
    return re.compile(r"(?<![A-Za-z0-9_])" + r"\s+".join(words) + r"(?![A-Za-z0-9_])", re.I)


def evaluate(spec, ev, ctx=None):
    """(score, reasons, relevant) of one specialist against the evidence.

    Relevant when one path glob matches, two distinct keywords match or, at review, one of the plugin's
    content rules trips on a line the change added. With a discovery context a confident match against the
    plugin's discovery block counts as well and adds to the score, but only with two independent signals in
    one paragraph (two strong phrases, or a strong phrase and a similarity to an intent) and with no
    negative dominating it. One strong word is not enough.
    """
    paths, text = ev.paths, ev.text
    reasons, pm, score = [], 0, 0
    for p in paths:
        for g in spec["paths"]:
            if glob_re(g).match(p):
                reasons.append("path %s matches %s" % (p, g))
                pm += 1
                break
    hits, seen = [], set()
    for k in spec["keywords"]:
        if k.lower() in seen:
            continue
        seen.add(k.lower())
        if kw_re(k).search(text):
            hits.append(k)
    if hits:
        reasons.append("keywords: " + ", ".join(hits))
    ch = content_hits(spec, ev) if ev.files else []
    for _, why in ch:
        reasons.append(why)
    score = 3 * pm + len(hits) + 3 * len(ch)
    relevant = pm >= 1 or len(hits) >= 2 or bool(ch)
    cand = ctx["cands"].get(spec.get("plugin")) if ctx else None
    if cand:
        try:
            conf, why, signals = ctx["cm"].score_document(text, cand, ctx["prepared"])
        except Exception:
            conf, why, signals = 0.0, "", 0
        if conf >= DISCOVERY_RELEVANT and signals >= 2:
            reasons.append("discovery: %s" % why)
            score += int(round(2 * conf))
            relevant = True
    return score, reasons, relevant


PATH_TOKEN = re.compile(r"[A-Za-z0-9_.@~-][A-Za-z0-9_.@~/-]*")


def mentioned_paths(text):
    out = []
    for m in PATH_TOKEN.finditer(text):
        t = m.group(0).strip(".,;:").lstrip("./") if m.group(0).startswith("./") else m.group(0).strip(".,;:")
        if "/" in t and "://" not in text[max(0, m.start() - 3):m.start() + 3] and t not in out:
            out.append(t)
    return out


def rel_target(repo, target):
    cand = target if os.path.isabs(target) else os.path.join(repo, target)
    if not os.path.exists(cand) and not os.path.isabs(target):
        cand = os.path.abspath(target)
    real = os.path.realpath(cand)
    rel = os.path.relpath(real, repo) if is_under(real, repo) else real
    return real, rel.replace(os.sep, "/")


class Unavailable(Exception):
    """The evidence to judge could not be read. It is reported and never treated as an empty diff."""


class Evidence:
    """What a stage reads: changed paths, text for keyword matching and, at review, the lines added per file."""

    def __init__(self, paths, text, meta, files=None, loader=None):
        self.paths, self.text, self.meta = paths, text, meta
        self.files = files or {}
        self._loader, self._cache = loader, {}

    def file_lines(self, path, src):
        key = (path, src)
        if key not in self._cache:
            self._cache[key] = self._loader(path, src) if self._loader else None
        return self._cache[key]


def design_evidence(repo, target, extra):
    real, rel = rel_target(repo, target)
    body = read_text(real)
    if body is None:
        raise Unavailable("the design target %s could not be read" % clean(target, 120))
    text = body + "\n" + extra
    paths = [rel] + [p for p in mentioned_paths(text) if p != rel]
    return Evidence(paths, text, {"status": "ok", "target": clean(rel, 120)})


def git_run(top, args, timeout=60, ok=(0,)):
    """Stdout of a git command in top. A failure or a timeout is Unavailable, never an empty result."""
    label = "git " + args[0]
    try:
        r = sh(["git"] + args, top, timeout)
    except subprocess.TimeoutExpired:
        raise Unavailable("%s timed out" % label)
    except (OSError, subprocess.SubprocessError) as e:
        raise Unavailable("%s could not run (%s)" % (label, type(e).__name__))
    if r.returncode not in ok:
        raise Unavailable("%s failed: %s" % (label, clean(r.stderr, 120) or "exit %d" % r.returncode))
    return r


def resolve_commit(top, ref, what):
    if not isinstance(ref, str) or not ref or ref.startswith("-"):
        raise Unavailable("%s ref %r is not usable" % (what, clean(ref, 60)))
    r = git_run(top, ["rev-parse", "--verify", "--quiet", ref + "^{commit}"], 20, ok=(0, 1))
    sha = r.stdout.strip()
    if r.returncode != 0 or not re.fullmatch(r"[0-9a-f]{40,64}", sha):
        raise Unavailable("%s ref %s is not a commit in this repository" % (what, clean(ref, 80)))
    return sha


HUNK = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@")


def parse_added(diff_text, src, into):
    """Add {(path, src): [(line number, text)]} for the lines a --unified=0 diff added."""
    path, header, n = None, False, 0
    for line in split_lines(diff_text):
        if line.startswith("diff --git "):
            path, header = None, True
        elif header and line.startswith("+++ "):
            name = line[4:].split("\t")[0]
            if name == "/dev/null":
                path = None
            else:
                if name.startswith('"') and name.endswith('"') and len(name) > 1:
                    try:
                        name = name[1:-1].encode("latin-1", "backslashreplace").decode("unicode_escape").encode("latin-1").decode("utf-8", "replace")
                    except (UnicodeError, ValueError):
                        name = ""
                path = name[2:] if name[:2] in ("a/", "b/") else name
                path = path or None
        elif line.startswith("@@"):
            header = False
            m = HUNK.match(line)
            n = int(m.group(1)) if m else 0
        elif not header and path and line.startswith("+"):
            into.setdefault((path, src), []).append((n, line[1:]))
            n += 1


def split_lines(text):
    """The lines of text as git numbers them: split on newlines only, not on form feeds or other separators
    that str.splitlines would also break at. A trailing carriage return is dropped."""
    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines.pop()
    return [l[:-1] if l.endswith("\r") else l for l in lines]


def name_list(out):
    return [x for x in out.split("\0") if x]


def git_diff(top, args):
    """(names, unified=0 text) for a git diff over args, or Unavailable."""
    base = ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames",
            "--src-prefix=a/", "--dst-prefix=b/"]
    names = name_list(git_run(top, base + ["--name-only", "-z"] + args).stdout)
    body = git_run(top, base + ["--unified=0"] + args).stdout
    return names, body


def review_evidence(repo, base, extra, head=None, since=None, uncommitted=False):
    """Evidence for the change under review, read from git or reported unavailable.

    The range is the merge base of base and head to head (the same as base...head), or since to head with
    --since. head defaults to HEAD, so a PR or another branch can be reviewed from any checkout. With
    uncommitted the changes of the work tree (staged and unstaged against HEAD, plus untracked files) are
    added, but only when head is the checked-out commit."""
    try:
        top = git_run(repo, ["rev-parse", "--show-toplevel"], 10).stdout.strip()
    except Unavailable:
        raise Unavailable("%s is not inside a git repository" % clean(os.path.basename(os.path.normpath(repo)) or repo, 80))
    if not top:
        raise Unavailable("the repository root could not be found")
    head_sha = resolve_commit(top, head or "HEAD", "head")
    if since:
        low = resolve_commit(top, since, "since")
        anc = git_run(top, ["merge-base", "--is-ancestor", low, head_sha], 20, ok=(0, 1))
        if anc.returncode != 0:
            raise Unavailable("since %s is not an ancestor of the head, so the incremental range cannot be read" % clean(since, 60))
    else:
        if not base:
            raise Unavailable("no base ref was given")
        b = resolve_commit(top, base, "base")
        mb = git_run(top, ["merge-base", b, head_sha], 20, ok=(0, 1))
        low = mb.stdout.strip()
        if mb.returncode != 0 or not low:
            raise Unavailable("base %s and the head share no merge base" % clean(base, 60))
    names, body = git_diff(top, [low, head_sha])
    files = {}
    parse_added(body, "head", files)
    meta = {"status": "ok", "range": "%s..%s" % (low, head_sha), "since": bool(since), "uncommitted": "no"}
    if uncommitted:
        cur = git_run(top, ["rev-parse", "--verify", "HEAD"], 10).stdout.strip()
        if cur != head_sha:
            meta["uncommitted"] = "skipped: the head is not the checked-out commit"
        else:
            wn, wbody = git_diff(top, ["HEAD"])
            parse_added(wbody, "work", files)
            names += wn
            untracked = name_list(git_run(top, ["ls-files", "--others", "--exclude-standard", "-z"]).stdout)[:200]
            for u in untracked:
                body_u = read_text(os.path.join(top, u), 65536)
                files[(u, "work")] = [(i + 1, l) for i, l in enumerate(split_lines(body_u))] if body_u else []
            names += untracked
            meta["uncommitted"] = "included"
            meta["untracked"] = len(untracked)
    paths = list(dict.fromkeys(names))
    meta["files"] = len(paths)
    text = "\n".join(l for ls in files.values() for _, l in ls) + "\n" + extra

    def loader(path, src):
        if src == "head":
            out = git_run(top, ["show", "%s:%s" % (head_sha, path)]).stdout
        else:
            out = read_text(os.path.join(top, path), 4 * MAX_BYTES)
            if out is None:
                raise Unavailable("%s could not be read from the work tree" % clean(path, 120))
        return split_lines(out)

    return Evidence(paths, text, meta, files, loader)


def indent_of(line):
    return len(line) - len(line.lstrip(" \t"))


def enclosing_ok(lines, n, enc):
    """True when the block that holds line n is the one the rule names.

    Walk up from line n through the lines that are less indented than the line reached so far. The first one
    that matches enc[0] decides: the answer is whether it also matches enc[1]. A less indented line that is
    not an opener (an if, for, with or try, say) is part of the same block chain, so its indentation becomes
    the new level and the walk goes on. When no less indented line is left, line n is outside every opener
    and the answer is False, which is where a call under a module-level `if __name__` lands."""
    opener, match = enc
    if not 1 <= n <= len(lines):
        return False
    cur = indent_of(lines[n - 1])
    for i in range(n - 2, -1, -1):
        l = lines[i]
        if not l.strip() or indent_of(l) >= cur:
            continue
        if opener.search(l):
            return bool(match.search(l))
        cur = indent_of(l)
    return False


def content_hits(spec, ev):
    """[(rule id, reason, count of files)] for the review.content rules the added lines trip."""
    hits = []
    for rule in spec.get("content") or []:
        globs = [glob_re(g) for g in rule["paths"]]
        first, nfiles = None, 0
        for (path, src), added in ev.files.items():
            if not any(g.match(path) for g in globs):
                continue
            hit = False
            for n, line in added:
                if len(line) > 4000 or not any(r.search(line) for r in rule["added"]):
                    continue
                if rule["enclosing"] and not enclosing_ok(ev.file_lines(path, src) or [], n, rule["enclosing"]):
                    continue
                hit = True
                break
            if hit:
                nfiles += 1
                first = first or path
        if first:
            why = "content %s in %s" % (rule["id"], first)
            if nfiles > 1:
                why += " (+%d more)" % (nfiles - 1)
            if rule["reason"]:
                why += ": " + rule["reason"]
            hits.append((rule["id"], why))
    return hits


# ---------- commands ----------

def entry(s):
    return {"plugin": s["plugin"], "domain": s["domain"], "label": s["label"], "covers": s["covers"],
            "root": s["root"], "design": s["design"], "review": s["review"]}


def cmd_list(repo):
    source, found = discover(repo)
    ok, invalid = installed_specialists(found)
    out = {"schemaVersion": SCHEMA, "source": source, "installed": [entry(s) for s in ok]}
    if invalid:
        out["invalid"] = invalid
    if SETTINGS_BAD:
        out["settings"] = "unreadable"
    return out


def cmd_select(repo, stage, target, base, extra, limit, head=None, since=None, uncommitted=False):
    source, found = discover(repo)
    ok, invalid = installed_specialists(found)
    try:
        ev = design_evidence(repo, target, extra) if stage == "design" else \
            review_evidence(repo, base, extra, head, since, uncommitted)
    except Unavailable as e:
        return unavailable(stage, str(e), invalid)
    cat, avail = catalog_specialists(repo)
    ctx = discovery_context(ok + cat)
    chosen, notrel = [], []
    try:
        for s in ok:
            agent = s[stage]
            score, reasons, rel = evaluate(s, ev, ctx)
            if agent and rel:
                chosen.append({"plugin": s["plugin"], "domain": s["domain"], "label": s["label"], "agent": agent,
                               "dispatch": "%s:%s" % (s["plugin"], agent), "score": score, "reasons": reasons})
            else:
                notrel.append({"plugin": s["plugin"], "domain": s["domain"]})
        chosen.sort(key=lambda c: (-c["score"], c["plugin"]))
        selected, deferred = chosen[:limit], chosen[limit:]
        have = {s["plugin"] for s in ok} | {n for n, _ in found}
        missing = []
        for s in cat:
            if s["plugin"] in have or not s[stage]:
                continue
            score, reasons, rel = evaluate(s, ev, ctx)
            if rel:
                missing.append((score, {"plugin": s["plugin"], "domain": s["domain"], "label": s["label"],
                                        "reasons": reasons}))
    except Unavailable as e:
        return unavailable(stage, str(e), invalid)
    missing.sort(key=lambda t: (-t[0], t[1]["plugin"]))
    missing = [m for _, m in missing]
    if selected or deferred:
        names = ["%s (%s)" % (c["domain"], "; ".join(r for r in c["reasons"]))
                 for c in selected]
        summary = "Specialists: " + ", ".join(names)
        if deferred:
            summary += ". Deferred: " + ", ".join(c["domain"] for c in deferred)
    elif ok:
        summary = "Specialists: none relevant to this change"
    elif avail:
        summary = "Specialists: none installed"
    else:
        summary = "Specialists: none installed; catalog unavailable"
    if selected or deferred or ok:
        if missing:
            summary += ". Not installed: " + ", ".join(m["domain"] for m in missing)
        elif avail:
            summary += ". Not installed: none relevant"
    elif missing:
        summary += ". Not installed: " + ", ".join(m["domain"] for m in missing)
    if stage == "review" and ev.meta.get("files") == 0 and not extra.strip():
        summary += ". The reviewed range changed no files"
    out = {"schemaVersion": SCHEMA, "stage": stage, "evidence": ev.meta, "selected": selected, "deferred": deferred,
           "notRelevant": notrel, "notInstalled": missing, "catalog": "found" if avail else "unavailable",
           "summary": summary + "."}
    if invalid:
        out["invalid"] = invalid
    if SETTINGS_BAD:
        out["settings"] = "unreadable"
        out["summary"] += " A settings file could not be read, so plugins may be treated as disabled."
    return out


def unavailable(stage, reason, invalid):
    """The result when the evidence could not be read: nothing chosen, and said so. Never 'none relevant'."""
    reason = clean(reason, 200)
    out = {"schemaVersion": SCHEMA, "stage": stage, "evidence": {"status": "unavailable", "reason": reason},
           "selected": [], "deferred": [], "notRelevant": [], "notInstalled": [], "catalog": "unavailable",
           "summary": "Specialists: %s evidence unavailable (%s); no specialist was chosen." % (stage, reason)}
    if invalid:
        out["invalid"] = invalid
    if SETTINGS_BAD:
        out["settings"] = "unreadable"
    return out


def build_parser():
    ap = Parser(prog="specialists.py", description=__doc__.strip().split("\n")[0])
    sub = ap.add_subparsers(dest="cmd")
    sub.required = True
    ls = sub.add_parser("list")
    ls.add_argument("--repo", default=None)
    se = sub.add_parser("select")
    se.add_argument("--stage", required=True, choices=["design", "review"])
    se.add_argument("--repo", default=None)
    se.add_argument("--target")
    se.add_argument("--base")
    se.add_argument("--head")
    se.add_argument("--since")
    se.add_argument("--uncommitted", action="store_true")
    se.add_argument("--text", default="")
    se.add_argument("--max", type=int, default=3)
    return ap


def main(argv):
    try:
        a = build_parser().parse_args(argv)
        if a.cmd == "select":
            if a.max < 1:
                raise Args("--max must be at least 1")
            if a.stage == "design":
                if not a.target or a.base or a.head or a.since or a.uncommitted:
                    raise Args("--stage design takes --target and nothing about a diff")
            elif a.target or not a.base:
                raise Args("--stage review takes --base (with optional --head, --since and --uncommitted), not --target")
    except Args as e:
        sys.stderr.write("specialists.py: %s\n" % e)
        return 2
    except SystemExit as e:
        if e.code == 0:
            return 0
        return 2
    repo = find_repo(a.repo)
    global WORK_ROOTS
    WORK_ROOTS = project_roots(repo)
    if a.cmd == "list":
        out = cmd_list(repo)
    else:
        out = cmd_select(repo, a.stage, a.target, a.base, a.text, a.max, a.head, a.since, a.uncommitted)
    print(json.dumps(out, indent=2))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except SystemExit:
        raise
    except Exception as e:  # never break the loop: report nothing selected
        print(json.dumps({"schemaVersion": SCHEMA, "source": "none", "installed": [], "selected": [],
                          "deferred": [], "notRelevant": [], "notInstalled": [], "catalog": "unavailable",
                          "evidence": {"status": "unavailable", "reason": "specialists.py failed (%s)" % type(e).__name__},
                          "summary": "Specialists: unavailable (%s); no specialist was chosen." % type(e).__name__}, indent=2))
        sys.exit(0)
