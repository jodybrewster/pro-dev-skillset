#!/usr/bin/env python3
"""Match a request to the specialist plugins of this marketplace and say which are missing.

    capability_match.py suggest --prompt TEXT [--repo DIR] [--min-confidence F] [--json]
    capability_match.py list    [--repo DIR] [--json]
    capability_match.py decline PLUGIN [--repo DIR] [--undo]

A plugin describes when it is relevant in a `discovery` block, inside its `specialist.json` or in a
`discovery.json` at its root: realistic requests that need it (`intents`), realistic requests that
share its vocabulary but do not (`negatives`), phrases that alone indicate the domain (`strong`),
ambiguous terms that count only beside other evidence (`weak`) and repo file globs that show the
project uses the technology (`stack`). There is no second registry: the plugin owns its block.

The score of a request against a plugin combines five signals as a noisy-or:

  a. similarity: TF-IDF cosine of the request to the plugin's intents against its negatives, with
     unigrams and unordered bigrams; a request closer to a negative than to any intent scores low
     (nearest-neighbour margin). A corpus of generic coding requests acts as a shared negative
  b. strong phrases found close together in the request
  c. weak terms, counted only when a, b, d or e already supports the plugin
  d. stack globs that match a file the repository tracks (git ls-files, cached per repo and HEAD)
  e. files the request names that match a stack or trigger glob

Standard library only, no network and no model. Reads `installed_plugins.json` and the marketplace
clone and never runs `claude`. `suggest` and `list` print text or JSON on stdout and exit 0; bad
arguments exit 2. `capability-nudge.py` in pro-core and `specialists.py` in pro-ai-sdlc-egm import
this file; the two copies are byte-identical (tests/check.mjs checks it).

Environment:
    PRO_DEV_DISCOVERY_CATALOG   a marketplace checkout to read the catalog from (tests)
    PRO_DEV_DISCOVERY_FILES     JSON list of repo files, used instead of git ls-files (tests)
    PRO_DEV_PLUGINS_ROOT        plugin state folder (default <claude home>/plugins)
    PRO_DEV_CLAUDE_HOME         Claude home (default CLAUDE_CONFIG_DIR, then ~/.claude)
    PRO_DEV_HOST                claude or codex, to skip host detection
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import stat
import subprocess
import sys
import tempfile
import time

MARKET = "pro-dev-skillset"
MAX_BYTES = 262144
NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]*$")
CONFIG_FILE = os.path.join(".claude", "pro-dev.json")
MAX_CONFIG_BYTES = 64 * 1024

# Confidence floors. The hook acts only above these; `suggest` shows more.
FLOOR_INSTALL = 0.62
FLOOR_INSTALLED = 0.80
FLOOR_SUGGEST = 0.35
NEG_FLOOR = 0.3  # a negative this close to the prompt and nearer than any intent weakens the evidence

# ---------- text ----------

STOP = frozenset((
    "a an and are as at be but by can do does for from has have how i if in into is it its me my "
    "no not of on or our so that the their them then there these they this to use used uses using "
    "want when whenever where which while who will with you your should also any all each than via "
    "per would could here please some just really need needs like make let lets get got we us was "
    "were been being am what why do did done about up out over very too more most other such "
    "still now new old one two same first last next only own off yet also both"
).split())

_NORM = [
    (re.compile(r"\bn\s*\+\s*1\b", re.I), " nplusone "),
    (re.compile(r"c#", re.I), " csharp "),
    (re.compile(r"f#", re.I), " fsharp "),
    (re.compile(r"\.net\b", re.I), " dotnet "),
    (re.compile(r"\bci\s*/\s*cd\b", re.I), " cicd "),
    (re.compile(r"\bnode\.js\b", re.I), " nodejs "),
    (re.compile(r"\bnext\.js\b", re.I), " nextjs "),
    (re.compile(r"\bru\s*/\s*s\b", re.I), " rus "),
    (re.compile(r"\bk8s\b", re.I), " kubernetes "),
    (re.compile(r"\bpostgres(?:ql)?\b", re.I), " postgres "),
    (re.compile(r"\bmulti[\s-]+tenan(?:t|cy)\b", re.I), " multitenant "),
    (re.compile(r"\bmulti[\s-]+region\b", re.I), " multiregion "),
]


def stem(w):
    """Light suffix stemmer: joins plural and verb forms and nothing more."""
    if len(w) <= 3:
        return w
    if w.endswith("ies") and len(w) > 4:
        return w[:-3] + "y"
    if w.endswith("sses"):
        return w[:-2]
    for suf in ("ingly", "edly", "ing", "ed", "ly", "es", "s"):
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            if suf == "s" and (w.endswith("ss") or w.endswith("us") or w.endswith("is")):
                break
            w = w[:-len(suf)]
            break
    if len(w) > 3 and re.search(r"([^aeiouls])\1$", w):
        w = w[:-1]
    if w.endswith("e") and len(w) > 4:
        w = w[:-1]
    return w


def tokens(text, keep_stop=False):
    t = text or ""
    for rx, rep in _NORM:
        t = rx.sub(rep, t)
    return [stem(w) for w in re.split(r"[^a-z0-9]+", t.lower()) if w and (keep_stop or w not in STOP)]


def features(toks):
    """Unigrams plus unordered adjacent pairs, so word order does not matter."""
    f = list(toks)
    for i in range(len(toks) - 1):
        a, b = toks[i], toks[i + 1]
        f.append(a + "|" + b if a <= b else b + "|" + a)
    return f


# Generic coding requests that no specialist should claim. They are a shared negative class: a
# request that sits nearer to one of these than to a plugin's intents scores low for the plugin.
GENERIC = [
    "Add a button to the settings page that saves the form",
    "Fix the CSS so the header stays on top when I scroll",
    "Rename this function and update the callers",
    "Write a unit test for the date parsing helper",
    "Why does this React component render twice",
    "Refactor this class into smaller functions",
    "Add a loading spinner while the page fetches data",
    "Update the README with the new setup steps",
    "Explain what this function does",
    "Fix the failing test in the checkout flow",
    "Add a dark mode toggle to the navigation bar",
    "Change the color of the primary button",
    "Make the table sortable by column",
    "Remove the unused imports from this file",
    "Write a commit message for these changes",
    "Add form validation to the signup page",
    "Fix the typo on the pricing page",
    "Split this long component into two",
    "How do I center a div",
    "Add a rollback button to the deploy page",
    "Move the sidebar to the right side of the layout",
    "Add pagination to the list view",
    "Write a regex that matches an email address",
    "The modal does not close when I press escape",
    "Add an index page that lists all the posts",
    "Bump the version and tag a release",
    "Show a toast when the save succeeds",
    "Open a pull request for this branch",
    "Debounce the search input",
    "Why is my git rebase failing",
]


# ---------- vector space ----------

class Corpus:
    def __init__(self, docs):
        self.n = max(1, len(docs))
        self.df = {}
        for d in docs:
            for f in set(features(d)):
                self.df[f] = self.df.get(f, 0) + 1

    def idf(self, f):
        return math.log(1.0 + self.n / (1.0 + self.df.get(f, 0)))

    def vec(self, toks):
        """L2-normalised TF-IDF over the features the corpus knows."""
        tf = {}
        for f in features(toks):
            if f in self.df:
                tf[f] = tf.get(f, 0) + 1
        v = {f: (1.0 + math.log(c)) * self.idf(f) for f, c in tf.items()}
        norm = math.sqrt(sum(x * x for x in v.values()))
        if norm == 0:
            return {}
        return {f: x / norm for f, x in v.items()}


def cosine(a, b):
    if len(a) > len(b):
        a, b = b, a
    return sum(x * b.get(f, 0.0) for f, x in a.items())


def phrase_hit(ptoks, phrase, pall=None):
    """True when every token of the phrase sits within a short window, in any order.

    A phrase that is a stopword plus one word ("on call") would reduce to that one word, so it must
    match as written against the unfiltered tokens `pall`.
    """
    want = tokens(phrase)
    if not want:
        return False
    full = tokens(phrase, keep_stop=True)
    if len(want) == 1 and len(full) > 1:
        return pall is not None and any(pall[i:i + len(full)] == full for i in range(len(pall) - len(full) + 1))
    if len(want) == 1:
        return want[0] in ptoks
    pos = {}
    for i, t in enumerate(ptoks):
        pos.setdefault(t, []).append(i)
    if any(t not in pos for t in want):
        return False
    limit = len(want) + 2
    for start in pos[want[0]]:
        lo = hi = start
        for t in want[1:]:
            best = min(pos[t], key=lambda p: abs(p - start))
            lo, hi = min(lo, best), max(hi, best)
        if hi - lo + 1 <= limit:
            return True
    return False


# ---------- candidates ----------

def str_list(v):
    if not isinstance(v, list):
        return []
    out = []
    for x in v:
        if isinstance(x, str) and x.strip():
            out.append(x.strip())
    return out


def normalize_discovery(raw):
    """The discovery block as five lists of strings, or None when it holds nothing usable."""
    if not isinstance(raw, dict):
        return None
    d = {k: str_list(raw.get(k)) for k in ("intents", "negatives", "strong", "weak", "stack")}
    if not d["intents"] and not d["strong"]:
        return None
    return d


def read_text(path, limit=MAX_BYTES):
    try:
        if not stat.S_ISREG(os.lstat(path).st_mode):
            return None
        with open(path, "rb") as fh:
            return fh.read(limit).decode("utf-8", "replace")
    except OSError:
        return None


def read_json(path, limit=MAX_BYTES):
    text = read_text(path, limit)
    if text is None:
        return None
    try:
        return json.loads(text)
    except ValueError:
        return None


def load_candidate(root, plugin):
    """A candidate from specialist.json or discovery.json at the plugin root, else None."""
    spec = read_json(os.path.join(root, "specialist.json"))
    disc = None
    head = None
    paths = []
    if isinstance(spec, dict):
        disc = normalize_discovery(spec.get("discovery"))
        head = spec
        trig = spec.get("triggers")
        if isinstance(trig, dict):
            paths = str_list(trig.get("paths"))
    if disc is None:
        alt = read_json(os.path.join(root, "discovery.json"))
        if isinstance(alt, dict):
            disc = normalize_discovery(alt.get("discovery", alt))
            head = alt
    if disc is None or not isinstance(head, dict):
        return None
    name = lambda k, d: head[k].strip() if isinstance(head.get(k), str) and head[k].strip() else d
    return {"plugin": plugin, "domain": name("domain", plugin), "label": name("label", plugin),
            "covers": name("covers", ""), "root": root, "paths": paths, **disc}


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
    return re.compile("^" + out + "$", re.I)


# ---------- scoring ----------

def sentences(text):
    parts = [p.strip() for p in re.split(r"(?<=[.?!])\s+|\n+", text) if p and p.strip()]
    return parts[:12]


def build_corpus(cands):
    docs = [tokens(g) for g in GENERIC]
    for c in cands:
        docs += [tokens(s) for s in c["intents"] + c["negatives"]]
    return Corpus(docs)


def prepare(cands):
    """Vectorise every intent, negative and generic request once."""
    corpus = build_corpus(cands)
    prepared = {"corpus": corpus, "generic": [corpus.vec(tokens(g)) for g in GENERIC], "by": {}}
    for c in cands:
        prepared["by"][c["plugin"]] = {
            "intents": [(s, corpus.vec(tokens(s))) for s in c["intents"]],
            "negatives": [(s, corpus.vec(tokens(s))) for s in c["negatives"]],
        }
    return prepared


def similarity(chunks, cand, prepared):
    """(strength 0..1, best intent, negative-dominant) from the nearest-neighbour margin.

    Each chunk of the prompt is compared with the plugin's intents and with its negatives plus the
    generic requests. A chunk nearer to a negative than to any intent adds no strength and marks
    the prompt negative-dominant, which weakens the phrase and term evidence too.
    """
    corpus = prepared["corpus"]
    mine = prepared["by"][cand["plugin"]]
    best, best_intent, dominant = 0.0, "", False
    for chunk in chunks:
        q = corpus.vec(tokens(chunk))
        if not q:
            continue
        pos, intent = 0.0, ""
        for text, v in mine["intents"]:
            s = cosine(q, v)
            if s > pos:
                pos, intent = s, text
        neg = max([cosine(q, v) for _, v in mine["negatives"]] + [cosine(q, v) for v in prepared["generic"]] + [0.0])
        if neg >= max(pos, NEG_FLOOR):
            dominant = True
            continue
        if pos <= 0:
            continue
        strength = min(1.0, pos / 0.55) * (1.0 - (neg / pos) ** 2)
        if strength > best:
            best, best_intent = strength, intent
    return best, best_intent, dominant


def mentioned_files(text):
    out = []
    for m in re.finditer(r"[A-Za-z0-9_.@~-][A-Za-z0-9_.@~/-]*", text):
        t = m.group(0).strip(".,;:")
        if len(t) < 3:
            continue
        if "/" in t or re.search(r"\.[A-Za-z0-9]{1,8}$", t):
            if "://" in text[max(0, m.start() - 3):m.start() + 3]:
                continue
            if t not in out:
                out.append(t.lstrip("./") if t.startswith("./") else t)
    return out[:20]


def score(prompt, cand, prepared, stack_hits=None, files=None):
    """(confidence 0..1, reason, parts) of a prompt against one candidate."""
    prompt = (prompt or "")[:2000]
    ptoks, pall = tokens(prompt), tokens(prompt, keep_stop=True)
    # a chunk of one word has no context, so it never counts as similar to an intent
    chunks = [c for c in [prompt] + [s for s in sentences(prompt) if s != prompt] if len(tokens(c)) >= 2]
    a, intent, killed = similarity(chunks, cand, prepared)

    strong, seen = [], []
    for ph in cand["strong"]:
        if phrase_hit(ptoks, ph, pall):
            wt = set(tokens(ph))
            if not any(wt <= s for s in seen):
                seen = [s for s in seen if not s <= wt]
                seen.append(wt)
                strong.append(ph)
    s = 0.0 if not strong else min(1.0, 0.65 + 0.15 * (len(strong) - 1))
    if killed:
        s *= 0.45 if len(strong) < 2 else 0.8

    weak = [w for w in cand["weak"] if phrase_hit(ptoks, w, pall)]
    stack_hits = stack_hits or []
    st = 0.12 if stack_hits else 0.0

    fhits = []
    globs = cand["stack"] + cand.get("paths", [])
    for f in (files if files is not None else mentioned_files(prompt)):
        base = f.replace("\\", "/")
        if any(glob_re(g).match(base) or glob_re(g).match("x/" + base) for g in globs):
            fhits.append(f)
    fs = 0.45 if fhits else 0.0

    support = a >= 0.15 or s > 0 or fs > 0 or st > 0
    w = min(0.2, 0.1 * len(weak)) if support and weak and not killed else 0.0

    parts = {"similarity": round(a, 3), "strong": strong, "weak": weak if w else [],
             "stack": stack_hits[:3], "files": fhits[:3]}
    conf = 1.0 - (1.0 - 0.85 * a) * (1.0 - s) * (1.0 - w) * (1.0 - fs) * (1.0 - (st if (a > 0.1 or s or w) else 0.0))
    if killed and not strong:
        conf *= 0.6
    conf = round(max(0.0, min(1.0, conf)), 3)

    bits = []
    if strong:
        bits.append("mentions " + ", ".join('"%s"' % x for x in strong[:3]))
    if fhits:
        bits.append("names " + ", ".join(fhits[:2]))
    if intent and a >= 0.35:
        bits.append('reads like "%s"' % intent[:70])
    if weak and w:
        bits.append("with " + ", ".join('"%s"' % x for x in weak[:2]))
    if stack_hits and st:
        bits.append("repo has " + ", ".join(stack_hits[:2]))
    reason = "; ".join(bits) if bits else "weak match"
    return conf, reason, parts


def score_document(text, cand, prepared, stack_hits=None):
    """Confidence of a long text (a design file, a diff) against a candidate, with a reason.

    The best sentence is scored as a prompt; strong phrases are counted over the whole text, so
    two distinct strong phrases in a document are enough on their own.
    """
    text = (text or "")[:60000]
    best, reason = 0.0, ""
    for sent in sentences(text)[:12] + [ln for ln in text.splitlines() if 15 < len(ln) < 300][:60]:
        c, r, _ = score(sent, cand, prepared, stack_hits, files=[])
        if c > best:
            best, reason = c, r
    ptoks, pall = tokens(text), tokens(text, keep_stop=True)
    hits = [ph for ph in cand["strong"] if phrase_hit(ptoks, ph, pall)]
    if len(hits) >= 2:
        c = min(1.0, 0.6 + 0.1 * (len(hits) - 2))
        if c > best:
            best, reason = c, "mentions " + ", ".join('"%s"' % x for x in hits[:3])
    return round(best, 3), reason


def rank(prompt, cands, stack_by_plugin=None, floor=0.0):
    """Candidates ranked by confidence, each with its reason, best first."""
    if not cands:
        return []
    prepared = prepare(cands)
    files = mentioned_files(prompt or "")
    out = []
    for c in cands:
        conf, reason, parts = score(prompt, c, prepared, (stack_by_plugin or {}).get(c["plugin"]), files)
        if conf >= floor:
            # an exact domain phrase is better evidence than word overlap, so it breaks near ties
            bonus = 0.1 if parts["strong"] else 0.0
            out.append({"plugin": c["plugin"], "domain": c["domain"], "label": c["label"],
                        "confidence": conf, "rank": round(conf + bonus, 3), "reason": reason, "parts": parts})
    out.sort(key=lambda r: (-r["rank"], r["plugin"]))
    return out


# ---------- repo, hosts and installs ----------

def find_repo(start=None):
    p = os.path.realpath(start or os.getcwd())
    while True:
        if os.path.exists(os.path.join(p, ".git")):
            return p
        up = os.path.dirname(p)
        if up == p:
            return os.path.realpath(start or os.getcwd())
        p = up


def git_dir(repo):
    """(gitdir, common git dir) without running git; both None outside a repository."""
    g = os.path.join(repo, ".git")
    if os.path.isdir(g):
        return g, g
    text = read_text(g, 4096)
    if text and text.startswith("gitdir:"):
        d = text[7:].strip()
        d = d if os.path.isabs(d) else os.path.join(repo, d)
        common = read_text(os.path.join(d, "commondir"), 4096)
        c = common.strip() if common else ""
        c = (c if os.path.isabs(c) else os.path.join(d, c)) if c else d
        return os.path.realpath(d), os.path.realpath(c)
    return None, None


def main_checkout(repo):
    _, common = git_dir(repo)
    if common and os.path.basename(common) == ".git":
        return os.path.dirname(common)
    return repo


def host():
    h = (os.environ.get("PRO_DEV_HOST") or "").strip().lower()
    if h in ("claude", "codex"):
        return h
    if os.environ.get("CLAUDE_PLUGIN_ROOT") or os.environ.get("CLAUDECODE") or os.environ.get("CLAUDE_PROJECT_DIR"):
        return "claude"
    if any(k.startswith("CODEX_") for k in os.environ):
        return "codex"
    if os.sep + ".codex" + os.sep in os.path.abspath(__file__):
        return "codex"
    return "claude"


def claude_home():
    return (os.environ.get("PRO_DEV_CLAUDE_HOME") or os.environ.get("CLAUDE_CONFIG_DIR")
            or os.path.join(os.path.expanduser("~"), ".claude"))


def plugins_root():
    return os.environ.get("PRO_DEV_PLUGINS_ROOT") or os.path.join(claude_home(), "plugins")


def is_under(path, ancestor):
    return path == ancestor or path.startswith(ancestor.rstrip(os.sep) + os.sep)


def covers(entry, roots):
    if entry.get("scope") == "user":
        return True
    pp = entry.get("projectPath")
    if not isinstance(pp, str) or not pp:
        return False
    real = os.path.realpath(pp)
    return any(is_under(r, real) or is_under(real, r) for r in roots)


def enabled_map(repo):
    """Merged enabledPlugins from user, project and local settings; later files win."""
    bases = list(dict.fromkeys((main_checkout(repo), repo)))
    paths = [os.path.join(claude_home(), "settings.json")]
    paths += [os.path.join(b, ".claude", "settings.json") for b in bases]
    paths += [os.path.join(b, ".claude", "settings.local.json") for b in bases]
    merged = {}
    for p in paths:
        data = read_json(p, 4 * MAX_BYTES)
        ep = data.get("enabledPlugins") if isinstance(data, dict) else None
        if isinstance(ep, dict):
            merged.update({k: v for k, v in ep.items() if isinstance(v, bool)})
    return merged


def codex_installs():
    """Best effort: plugin entries of this marketplace in ~/.codex/config.toml, else None."""
    try:
        import tomllib
        home = os.environ.get("CODEX_HOME") or os.path.join(os.path.expanduser("~"), ".codex")
        text = read_text(os.path.join(home, "config.toml"), 4 * MAX_BYTES)
        if text is None:
            return None
        plugins = tomllib.loads(text).get("plugins")
    except Exception:
        return None
    if not isinstance(plugins, dict):
        return None
    out = {}
    for key, val in plugins.items():
        name, _, mkt = key.partition("@")
        if mkt == MARKET and isinstance(val, dict):
            out[name] = {"enabled": val.get("enabled", True) is not False, "root": None, "version": ""}
    return out


def installs(repo):
    """{"source", "known", "installed": {plugin: {enabled, root, version}}, "off": set}.

    `known` is False when the host's install records could not be read, in which case nobody should
    be told a plugin is missing. `off` holds plugins explicitly disabled in settings, installed or not.
    """
    if host() == "codex":
        found = codex_installs()
        if found is None:
            return {"source": "none", "known": False, "installed": {}, "off": set()}
        return {"source": "codex-config", "known": True, "installed": found,
                "off": {n for n, v in found.items() if not v["enabled"]}}
    data = read_json(os.path.join(plugins_root(), "installed_plugins.json"), 4 * MAX_BYTES)
    plugins = data.get("plugins") if isinstance(data, dict) else None
    if not isinstance(plugins, dict):
        return {"source": "none", "known": False, "installed": {}, "off": set()}
    roots = list(dict.fromkeys((repo, main_checkout(repo))))
    flags = enabled_map(repo)
    inst = {}
    # a plugin switched off in settings is off whether or not it has an install record here
    off = {k.partition("@")[0] for k, v in flags.items() if v is False and k.partition("@")[2] == MARKET}
    for key, recs in plugins.items():
        name, _, mkt = key.partition("@")
        if mkt != MARKET:
            continue
        for r in recs if isinstance(recs, list) else []:
            if isinstance(r, dict) and covers(r, roots) and name not in inst:
                ip = r.get("installPath")
                inst[name] = {"enabled": flags.get(key) is not False, "version": str(r.get("version") or ""),
                              "root": os.path.realpath(ip) if isinstance(ip, str) and ip else None}
    return {"source": "installed-json", "known": True, "installed": inst, "off": off}


def catalog_base(repo):
    """The marketplace checkout holding plugins/, or None."""
    env = os.environ.get("PRO_DEV_DISCOVERY_CATALOG")
    tries = [env] if env else []
    tries.append(repo)
    km = read_json(os.path.join(plugins_root(), "known_marketplaces.json"))
    ent = km.get(MARKET) if isinstance(km, dict) else None
    loc = ent.get("installLocation") if isinstance(ent, dict) else None
    if isinstance(loc, str):
        tries.append(loc)
    here = os.path.dirname(os.path.abspath(__file__))
    tries.append(os.path.normpath(os.path.join(here, "..", "..", "..")))
    tries.append(os.path.join(os.path.expanduser("~"), ".codex", "marketplaces", MARKET))
    for base in tries:
        if not base:
            continue
        mp = read_json(os.path.join(base, ".claude-plugin", "marketplace.json"))
        if isinstance(mp, dict) and mp.get("name") == MARKET and os.path.isdir(os.path.join(base, "plugins")):
            return base
    return None


def catalog_candidates(repo):
    """(candidates from the marketplace, found). Plugins without a discovery block are skipped."""
    base = catalog_base(repo)
    if not base:
        return [], False
    pdir = os.path.join(base, "plugins")
    out = []
    try:
        names = sorted(os.listdir(pdir))
    except OSError:
        return [], False
    for n in names:
        root = os.path.join(pdir, n)
        if os.path.isdir(root) and not os.path.islink(root):
            c = load_candidate(root, n)
            if c:
                out.append(c)
    return out, True


def candidates(repo):
    """Every candidate with its status: installed, disabled or available (plus the install facts)."""
    inst = installs(repo)
    cat, found = catalog_candidates(repo)
    by = {c["plugin"]: c for c in cat}
    for name, rec in inst["installed"].items():
        if name not in by and rec.get("root"):
            c = load_candidate(rec["root"], name)
            if c:
                by[name] = c
    out = []
    for name in sorted(by):
        c = dict(by[name])
        rec = inst["installed"].get(name)
        if name in inst["off"] or (rec and not rec["enabled"]):
            c["status"] = "disabled"
        elif rec:
            c["status"] = "installed"
        else:
            c["status"] = "available"
        c["installRoot"] = rec.get("root") if rec else None
        c["version"] = rec.get("version", "") if rec else ""
        out.append(c)
    return out, inst, found


def install_command(plugin, h=None):
    if (h or host()) == "codex":
        return "codex plugin add %s@%s" % (plugin, MARKET)
    return "claude plugin install %s@%s --scope project" % (plugin, MARKET)


def activation_note(h=None):
    if (h or host()) == "codex":
        return "A plugin added this way is active only in a new Codex session. Its hooks run only after the person trusts them in /hooks."
    return "The plugin is not active until the person runs /reload-plugins or starts a new session; the assistant cannot run that command."


# ---------- skills of an installed plugin ----------

def skill_catalog(root):
    out = []
    sdir = os.path.join(root, "skills") if root else ""
    try:
        names = sorted(os.listdir(sdir))
    except OSError:
        return out
    for n in names:
        text = read_text(os.path.join(sdir, n, "SKILL.md"), 16384)
        if not text or not text.startswith("---"):
            continue
        end = text.find("\n---", 3)
        desc = ""
        for line in (text[3:end] if end > 0 else "").splitlines():
            if line.startswith("description:"):
                desc = line.split(":", 1)[1].strip().strip("\"'")
        out.append((n, desc))
    return out


def best_skill(prompt, root):
    """The skill of the plugin whose description reads closest to the prompt, or None."""
    skills = skill_catalog(root)
    if not skills:
        return None
    docs = [tokens(n.replace("-", " ") + " " + d) for n, d in skills]
    corpus = Corpus(docs)
    q = corpus.vec(tokens(prompt))
    best, name = 0.0, None
    for (n, _), d in zip(skills, docs):
        s = cosine(q, corpus.vec(d))
        if s > best:
            best, name = s, n
    return name if best > 0.05 else None


# ---------- stack ----------

def state_dir():
    d = os.environ.get("PRO_DEV_DISCOVERY_STATE") or os.path.join(tempfile.gettempdir(), "pro-dev-discovery-%s" % _uid())
    try:
        os.makedirs(d, mode=0o700, exist_ok=True)
    except OSError:
        return None
    return d


def _uid():
    try:
        return str(os.getuid())
    except AttributeError:
        return "u"


def digest(*parts):
    return hashlib.sha1("\0".join(parts).encode("utf-8", "replace")).hexdigest()[:16]


def repo_files(repo):
    forced = os.environ.get("PRO_DEV_DISCOVERY_FILES")
    if forced:
        try:
            v = json.loads(forced)
            if isinstance(v, list):
                return [str(x) for x in v][:50000]
        except ValueError:
            pass
    gd, _ = git_dir(repo)
    if gd:
        try:
            r = subprocess.run(["git", "ls-files", "-z"], cwd=repo, capture_output=True, timeout=2,
                               stdin=subprocess.DEVNULL)
            if r.returncode == 0:
                return [p for p in r.stdout.decode("utf-8", "replace").split("\0") if p][:20000]
        except (OSError, subprocess.SubprocessError):
            return []
        return []
    out = []
    for dirpath, dirs, files in os.walk(repo):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d not in ("node_modules", "venv", "__pycache__")]
        depth = os.path.relpath(dirpath, repo).count(os.sep)
        if depth >= 3:
            dirs[:] = []
        for f in files:
            out.append(os.path.relpath(os.path.join(dirpath, f), repo).replace(os.sep, "/"))
        if len(out) > 2000:
            break
    return out


def stack_matches(repo, cands, budget=0.08):
    """{plugin: [globs present in the repo]}, cached per repo, HEAD and index time in a temp file."""
    wanted = {g for c in cands for g in c["stack"]}
    if not wanted:
        return {}
    gd, _ = git_dir(repo)
    head = (read_text(os.path.join(gd, "HEAD"), 512) or "") if gd else ""
    try:
        idx = str(os.stat(os.path.join(gd, "index")).st_mtime_ns) if gd else ""
    except OSError:
        idx = ""
    key = digest(repo, head.strip(), idx, os.environ.get("PRO_DEV_DISCOVERY_FILES", ""))
    sd = state_dir()
    path = os.path.join(sd, "stack-%s.json" % key) if sd else None
    cache = {}
    if path:
        c = read_json(path)
        if isinstance(c, dict):
            cache = {k: bool(v) for k, v in c.items()}
    missing = [g for g in sorted(wanted) if g not in cache]
    if missing:
        files = repo_files(repo)
        t0 = time.monotonic()
        done = True
        for g in missing:
            rx = glob_re(g)
            cache[g] = any(rx.match(f) for f in files)
            if time.monotonic() - t0 > budget:
                done = False
                break
        if done and path:
            try:
                tmp = path + ".%d" % os.getpid()
                with open(tmp, "w", encoding="utf-8") as fh:
                    json.dump(cache, fh)
                os.replace(tmp, path)
            except OSError:
                pass
    return {c["plugin"]: [g for g in c["stack"] if cache.get(g)] for c in cands}


# ---------- config and declines ----------

def config_problem(repo):
    claude_dir = os.path.join(repo, ".claude")
    try:
        os.lstat(claude_dir)
    except FileNotFoundError:
        return None
    except OSError as exc:
        return "cannot inspect %s (%s)" % (claude_dir, exc)
    if os.path.realpath(claude_dir) != os.path.join(os.path.realpath(repo), ".claude"):
        return "%s is a symlink or resolves outside the repo" % claude_dir
    path = os.path.join(repo, CONFIG_FILE)
    try:
        st = os.lstat(path)
    except FileNotFoundError:
        return None
    except OSError as exc:
        return "cannot inspect %s (%s)" % (path, exc)
    if not stat.S_ISREG(st.st_mode):
        return "%s is not a regular file" % path
    return None


def read_config(repo):
    """(data, malformed). A missing file is an empty record."""
    if config_problem(repo):
        return {}, True
    path = os.path.join(repo, CONFIG_FILE)
    if not os.path.lexists(path):
        return {}, False
    text = read_text(path, MAX_CONFIG_BYTES + 1)
    if text is None or len(text) > MAX_CONFIG_BYTES:
        return {}, True
    try:
        data = json.loads(text)
    except ValueError:
        return {}, True
    return (data, False) if isinstance(data, dict) else ({}, True)


def discovery_config(repo):
    """(enabled, declined set) from `.claude/pro-dev.json` under `discovery`."""
    data, _ = read_config(repo)
    d = data.get("discovery")
    if not isinstance(d, dict):
        return True, set()
    declined = {x for x in d.get("declined", []) if isinstance(x, str)} if isinstance(d.get("declined"), list) else set()
    return d.get("enabled") is not False, declined


def set_declined(repo, plugin, undo=False):
    """Record or remove a decline. Returns (changed, message). Writes nothing on an unsafe or bad file."""
    if not NAME_RE.match(plugin or ""):
        return False, "not a plugin name: %r" % plugin
    problem = config_problem(repo)
    if problem:
        return False, problem + "; nothing was written"
    data, malformed = read_config(repo)
    if malformed:
        return False, "%s is not valid JSON; fix or delete it, then retry. Nothing was written." % CONFIG_FILE
    disc = data.get("discovery") if isinstance(data.get("discovery"), dict) else {}
    cur = [x for x in disc.get("declined", []) if isinstance(x, str)] if isinstance(disc.get("declined"), list) else []
    new = [x for x in cur if x != plugin] if undo else sorted(set(cur) | {plugin})
    if new == cur:
        return False, "no change: %s was %s" % (plugin, "not declined" if undo else "already declined")
    disc["declined"] = new
    data["discovery"] = disc
    claude_dir = os.path.join(repo, ".claude")
    os.makedirs(claude_dir, exist_ok=True)
    if config_problem(repo):
        return False, "%s changed while writing; nothing was written" % claude_dir
    path = os.path.join(repo, CONFIG_FILE)
    fd, tmp = tempfile.mkstemp(dir=claude_dir, prefix=".pro-dev.json.")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            fh.write(json.dumps(data, indent=2, sort_keys=True) + "\n")
        os.chmod(tmp, 0o644)
        os.replace(tmp, path)
    except OSError as exc:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        return False, "could not write %s (%s)" % (CONFIG_FILE, exc)
    return True, "%s %s in %s" % (plugin, "no longer declined" if undo else "declined", CONFIG_FILE)


# ---------- commands ----------

def status_rows(repo):
    cands, inst, found = candidates(repo)
    _, declined = discovery_config(repo)
    rows = []
    for c in cands:
        rows.append({"plugin": c["plugin"], "domain": c["domain"], "label": c["label"], "covers": c["covers"],
                     "status": c["status"], "version": c["version"], "declined": c["plugin"] in declined,
                     "install": install_command(c["plugin"]) if c["status"] == "available" else None})
    return rows, inst, found


def cmd_list(repo):
    rows, inst, found = status_rows(repo)
    return {"host": host(), "source": inst["source"], "installRecordsRead": inst["known"],
            "catalog": "found" if found else "unavailable",
            "installed": [r for r in rows if r["status"] == "installed"],
            "disabled": [r for r in rows if r["status"] == "disabled"],
            "available": [r for r in rows if r["status"] == "available"],
            "activation": activation_note()}


def cmd_suggest(repo, prompt, min_conf):
    cands, inst, found = candidates(repo)
    hits = stack_matches(repo, cands)
    _, declined = discovery_config(repo)
    res = []
    for r in rank(prompt, cands, hits, floor=min_conf):
        c = next(x for x in cands if x["plugin"] == r["plugin"])
        row = {"plugin": r["plugin"], "domain": r["domain"], "confidence": r["confidence"], "reason": r["reason"],
               "status": c["status"], "declined": r["plugin"] in declined}
        if c["status"] == "available":
            row["install"] = install_command(r["plugin"])
        elif c["status"] == "installed":
            sk = best_skill(prompt, c.get("installRoot"))
            if sk:
                row["skill"] = "%s:%s" % (r["plugin"], sk)
        res.append(row)
    return {"host": host(), "catalog": "found" if found else "unavailable", "installRecordsRead": inst["known"],
            "results": res, "activation": activation_note()}


def render_list(out):
    lines = ["host: %s; install records: %s; catalog: %s" % (out["host"], "read" if out["installRecordsRead"] else "not readable", out["catalog"])]
    for key in ("installed", "disabled", "available"):
        rows = out[key]
        lines.append("%s (%d)" % (key, len(rows)))
        for r in rows:
            extra = ""
            if key == "available":
                extra = " - %s%s" % (r["install"], " (declined here)" if r["declined"] else "")
            lines.append("  %s: %s%s" % (r["plugin"], r["covers"][:90], extra))
    lines.append(out["activation"])
    return "\n".join(lines)


def render_suggest(out):
    if not out["results"]:
        return "No specialist plugin fits this request."
    lines = []
    for r in out["results"]:
        tail = {"available": "not installed: " + r.get("install", ""), "installed": "installed" + (", skill " + r["skill"] if r.get("skill") else ""),
                "disabled": "installed but disabled"}[r["status"]]
        lines.append("%s %.2f %s - %s%s" % (r["plugin"], r["confidence"], tail, r["reason"], " [declined here]" if r["declined"] else ""))
    lines.append(out["activation"])
    return "\n".join(lines)


class Args(Exception):
    pass


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Args(message)


def build_parser():
    ap = Parser(prog="capability_match.py", description=__doc__.strip().split("\n")[0])
    sub = ap.add_subparsers(dest="cmd")
    sub.required = True
    s = sub.add_parser("suggest")
    s.add_argument("--prompt", required=True)
    s.add_argument("--repo", default=None)
    s.add_argument("--min-confidence", type=float, default=FLOOR_SUGGEST)
    s.add_argument("--json", action="store_true")
    ls = sub.add_parser("list")
    ls.add_argument("--repo", default=None)
    ls.add_argument("--json", action="store_true")
    d = sub.add_parser("decline")
    d.add_argument("plugin")
    d.add_argument("--repo", default=None)
    d.add_argument("--undo", action="store_true")
    return ap


def main(argv):
    try:
        a = build_parser().parse_args(argv)
    except Args as e:
        sys.stderr.write("capability_match.py: %s\n" % e)
        return 2
    except SystemExit as e:
        return 0 if e.code == 0 else 2
    repo = find_repo(a.repo)
    if a.cmd == "decline":
        changed, msg = set_declined(repo, a.plugin, a.undo)
        print(msg)
        return 0
    out = cmd_list(repo) if a.cmd == "list" else cmd_suggest(repo, a.prompt, a.min_confidence)
    if a.json:
        print(json.dumps(out, indent=2))
    else:
        print(render_list(out) if a.cmd == "list" else render_suggest(out))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except SystemExit:
        raise
    except Exception as e:  # discovery is advice; it never breaks a session
        print("capability_match.py: unavailable (%s)" % type(e).__name__)
        sys.exit(0)
