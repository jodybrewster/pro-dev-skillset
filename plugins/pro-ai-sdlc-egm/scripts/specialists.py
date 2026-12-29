#!/usr/bin/env python3
"""Find installed specialist plugins and pick the ones relevant to a design or a diff.

    specialists.py list   [--repo DIR]
    specialists.py select --stage design|review [--repo DIR] (--target FILE | --base REF)
                          [--text TEXT] [--max N]

A specialist plugin (architecture now, others later) carries a `specialist.json` at its
root: its domain, the paths and keywords that make it relevant, and the agent it offers at
the design and review steps. This loop never depends on one. It asks this script which
installed and enabled specialists fit the change and dispatches `<plugin>:<agent>` for each.

`list` prints every installed, enabled specialist covering the repo. `select` scores them
against the evidence of the stage and names which to dispatch, which to defer past --max,
which are not relevant and which relevant ones from the marketplace catalog are not
installed. Only plugins from the pro-dev-skillset marketplace count.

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


def main_checkout(repo):
    try:
        r = sh(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], repo, 10)
        if r.returncode == 0 and r.stdout.strip():
            return os.path.realpath(os.path.dirname(r.stdout.strip()))
    except (OSError, subprocess.SubprocessError):
        pass
    return repo



WORK_REPO = None


def safe_env_path(name):
    """An env override resolved with realpath, or None when unset or when it resolves inside the repo
    being worked on: a cloned repo's project settings can set env, so it cannot choose what is trusted."""
    raw = os.environ.get(name)
    if not raw:
        return None
    real = os.path.realpath(raw)
    repo = WORK_REPO or find_repo(None)
    repo = os.path.realpath(repo)
    if real == repo or real.startswith(repo.rstrip(os.sep) + os.sep):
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
    if entry.get("scope") == "user":
        return True
    pp = entry.get("projectPath")
    if not isinstance(pp, str) or not pp:
        return False
    real = os.path.realpath(pp)
    return any(is_under(r, real) or real == r or is_under(real, r) for r in roots)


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
    bases = list(dict.fromkeys((main_checkout(repo), repo)))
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
    roots = list(dict.fromkeys((repo, main_checkout(repo))))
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
    agents = {}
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
    return {"domain": clean(d["domain"], 80) or "specialist", "label": clean(d["label"], 80) or "Specialist",
            "covers": clean(d["covers"], 200), "paths": [c for c in (clean(x, 120) for x in paths) if c],
            "keywords": [c for c in (clean(x, 60) for x in kws) if c], "design": agents["design"],
            "review": agents["review"]}, None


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


def evaluate(spec, paths, text, ctx=None):
    """(score, reasons, relevant) of one specialist against the evidence.

    Relevant when one path glob matches or two distinct keywords match. With a discovery context a
    confident match against the plugin's discovery block counts as well and adds to the score, but only
    with two independent signals in one paragraph (two strong phrases, or a strong phrase and a similarity
    to an intent) and with no negative dominating it. One strong word is not enough.
    """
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
    score = 3 * pm + len(hits)
    relevant = pm >= 1 or len(hits) >= 2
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


def design_evidence(repo, target, extra):
    real, rel = rel_target(repo, target)
    body = read_text(real) or ""
    text = body + "\n" + extra
    paths = [rel] + [p for p in mentioned_paths(text) if p != rel]
    return paths, text


def review_evidence(repo, base, extra):
    paths, added = [], []
    try:
        r = sh(["git", "diff", "--name-only", base + "...HEAD"], repo)
        if r.returncode == 0:
            paths = [p.strip() for p in r.stdout.splitlines() if p.strip()]
        d = sh(["git", "diff", "--unified=0", base + "...HEAD"], repo, 60)
        if d.returncode == 0:
            added = [l[1:] for l in d.stdout.splitlines() if l.startswith("+") and not l.startswith("+++")]
    except (OSError, subprocess.SubprocessError):
        pass
    return paths, "\n".join(added) + "\n" + extra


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


def cmd_select(repo, stage, target, base, extra, limit):
    source, found = discover(repo)
    ok, invalid = installed_specialists(found)
    paths, text = design_evidence(repo, target, extra) if stage == "design" else review_evidence(repo, base, extra)
    cat, avail = catalog_specialists(repo)
    ctx = discovery_context(ok + cat)
    chosen, notrel = [], []
    for s in ok:
        agent = s[stage]
        score, reasons, rel = evaluate(s, paths, text, ctx)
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
        score, reasons, rel = evaluate(s, paths, text, ctx)
        if rel:
            missing.append((score, {"plugin": s["plugin"], "domain": s["domain"], "label": s["label"],
                                    "reasons": reasons}))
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
    out = {"schemaVersion": SCHEMA, "stage": stage, "selected": selected, "deferred": deferred,
           "notRelevant": notrel, "notInstalled": missing, "catalog": "found" if avail else "unavailable",
           "summary": summary + "."}
    if invalid:
        out["invalid"] = invalid
    if SETTINGS_BAD:
        out["settings"] = "unreadable"
        out["summary"] += " A settings file could not be read, so plugins may be treated as disabled."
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
    g = se.add_mutually_exclusive_group(required=True)
    g.add_argument("--target")
    g.add_argument("--base")
    se.add_argument("--text", default="")
    se.add_argument("--max", type=int, default=3)
    return ap


def main(argv):
    try:
        a = build_parser().parse_args(argv)
        if a.cmd == "select":
            if a.max < 1:
                raise Args("--max must be at least 1")
            if (a.stage == "design") != bool(a.target):
                raise Args("--stage design takes --target and --stage review takes --base")
    except Args as e:
        sys.stderr.write("specialists.py: %s\n" % e)
        return 2
    except SystemExit as e:
        if e.code == 0:
            return 0
        return 2
    repo = find_repo(a.repo)
    global WORK_REPO
    WORK_REPO = repo
    if a.cmd == "list":
        out = cmd_list(repo)
    else:
        out = cmd_select(repo, a.stage, a.target, a.base, a.text, a.max)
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
                          "summary": "Specialists: unavailable (%s)." % type(e).__name__}, indent=2))
        sys.exit(0)
