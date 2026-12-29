#!/usr/bin/env python3
"""Match a request to the specialist plugins of this marketplace and say which are missing.

    capability_match.py suggest --prompt TEXT [--repo DIR] [--min-confidence F] [--json]
    capability_match.py list    [--repo DIR] [--json]
    capability_match.py decline PLUGIN [--repo DIR] [--undo]
    capability_match.py dismiss PLUGIN --session KEY [--repo DIR]

A plugin describes when it is relevant in a `discovery` block, inside its `specialist.json` or in a
`discovery.json` at its root: realistic requests that need it (`intents`), realistic requests that
share its vocabulary but do not (`negatives`), phrases that alone indicate the domain (`strong`),
ambiguous terms that count only beside other evidence (`weak`), repo file globs that show the
project uses the technology (`stack`) and, optionally, regular expressions for diagnostic and plan
formats (`patterns`). There is no second registry: the plugin owns its block.

`decline` records a persistent project decline in `.claude/pro-dev.json` (shared with the team, used
only when the person says not to suggest a plugin for this project). `dismiss` is a personal "not now":
session-scoped, kept in the private state folder, never written into the project.

An install record counts for a project when it is user scope, or when its projectPath resolves to the
project root (or, in a linked worktree, the main checkout of the same repository); see `covers`.

The score of a request against a plugin combines six signals as a noisy-or:

  a. similarity: TF-IDF cosine of the request to the plugin's intents against its negatives, with
     unigrams and unordered bigrams; a request closer to a negative than to any intent scores low
     (nearest-neighbour margin). A corpus of generic coding requests acts as a shared negative
  b. strong phrases found close together in the request
  c. weak terms, counted only when a, b, d or e already supports the plugin
  d. stack globs that match a file the repository tracks (git ls-files, cached per repo and HEAD)
  e. files the request names that match a stack or trigger glob
  f. session context: the plugin's domain was the subject of a recent turn (the caller passes it in)

Standard library only, no network and no model. Reads `installed_plugins.json` and the marketplace
clone and never runs `claude`. `suggest` and `list` print text or JSON on stdout and exit 0; bad
arguments exit 2. `capability-nudge.py` in pro-core and `specialists.py` in pro-ai-sdlc-egm import
this file; the two copies are byte-identical (tests/check.mjs checks it).

The catalog is read from the host's record of the pro-dev-skillset marketplace
(`known_marketplaces.json`) or from the marketplace checkout this script ships in. The repository
being worked on is never read as a catalog: a hostile checkout could otherwise put text into the
hook output. Every string a plugin supplies is cut to a short length and stripped of backticks,
newlines and control characters before it can reach that output.

Environment:
    PRO_DEV_DISCOVERY_CATALOG   a marketplace checkout to read the catalog from; when set it is the only
                                catalog that is tried (development and tests)
    PRO_DEV_DISCOVERY_FILES     JSON list of repo files, used instead of git ls-files (tests)
    PRO_DEV_DISCOVERY_STATE     state folder (tests); it must be a real folder owned by the user, mode 700
    PRO_DEV_DISCOVERY_STACK_BUDGET  seconds one prompt may spend on stack globs (default 0.08)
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
import unicodedata
import stat
import subprocess
import sys
import tempfile
import time

MARKET = "pro-dev-skillset"
MAX_BYTES = 262144
NAME_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]*")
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
    "Add a copy button next to the code sample",
    "Parse the id from the URL in the checkout script",
]

# Chatter that carries no subject: acknowledgements and go-aheads. Like GENERIC it is a shared negative, but
# unlike a coding request it does not mean the subject changed, so it never clears the session context.
CHATTER = [
    "Ok sounds good, go ahead with that",
    "Yes please continue with the plan",
    "Right, that works for us too",
    "Thanks, that looks good to me",
    "Great, go on and do the next step",
    "Okay, let's go with option two then",
    "Sure, do that and show me the result",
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

def _unsafe_char(ch):
    return ch == "`" or unicodedata.category(ch) in ("Cc", "Cf", "Co", "Cs", "Zl", "Zp")


def clean(value, cap):
    """One line of plain text for the hook output: no backticks, newlines or control characters, at most cap characters."""
    text = "".join(" " if _unsafe_char(c) else c for c in (value if isinstance(value, str) else ""))
    return " ".join(text.split())[:cap].rstrip()


def str_list(v, cap=200, limit=80):
    if not isinstance(v, list):
        return []
    out = []
    for x in v:
        c = clean(x, cap)
        if c:
            out.append(c)
        if len(out) >= limit:
            break
    return out


MAX_PATTERNS = 12
PATTERN_CAP = 100
PATTERN_INPUT = 500  # characters of a request a pattern is run against
MAX_REPEAT_BOUND = 60
MAX_REPEATS = 6
MAX_ALTERNATIVES = 20

try:  # Python 3.11 and later
    import re._parser as _rparse
    import re._constants as _rconst
except ImportError:  # pragma: no cover - older Pythons
    try:
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            import sre_parse as _rparse
            import sre_constants as _rconst
    except ImportError:
        _rparse = _rconst = None


def _op(name):
    return getattr(_rconst, name, None) if _rconst else None


def _pattern_ok(items, st):
    """Walk a parsed pattern and say whether every node is on the allowlist.

    Allowed: literals, character classes and categories, `.`, anchors and `\\b`, non-capturing and plain groups
    and alternation. A quantifier may sit only on a single literal, class, category or `.`; there is at most
    one unbounded `*` or `+` in a pattern, every other bound is at most 60 and at most 6 quantifiers in all.
    Not allowed: a quantifier on a group, lookarounds, back references, conditionals, atomic groups and inline
    flags. Without a group to repeat and with at most one open-ended repeat a pattern cannot backtrack
    exponentially, and with one open-ended repeat it cannot do so polynomially either."""
    repeats = tuple(x for x in (_op("MAX_REPEAT"), _op("MIN_REPEAT"), _op("POSSESSIVE_REPEAT")) if x is not None)
    banned = tuple(x for x in (_op("GROUPREF"), _op("GROUPREF_EXISTS"), _op("ASSERT"), _op("ASSERT_NOT"),
                               _op("ATOMIC_GROUP"), _op("CALL")) if x is not None)
    leaf = tuple(x for x in (_op("LITERAL"), _op("NOT_LITERAL"), _op("IN"), _op("ANY"), _op("CATEGORY")) if x is not None)
    for op, av in items:
        if op in banned:
            return False
        if op in repeats:
            lo, hi, sub = av
            if len(sub) != 1 or sub[0][0] not in leaf:
                return False
            st["repeats"] += 1
            if hi == _rconst.MAXREPEAT:
                st["open"] += 1
            elif hi > MAX_REPEAT_BOUND:
                return False
            if st["repeats"] > MAX_REPEATS or st["open"] > 1:
                return False
        elif op == _op("SUBPATTERN"):
            _, add_flags, del_flags, sub = av
            if add_flags or del_flags or not _pattern_ok(sub, st):
                return False
        elif op == _op("BRANCH"):
            if len(av[1]) > MAX_ALTERNATIVES or not all(_pattern_ok(alt, st) for alt in av[1]):
                return False
    return True


def _extension_group(raw):
    """True when the pattern holds `(?` that does not open a plain `(?:` group: inline flags, named groups,
    comments, lookarounds and conditionals. The parser drops some of these without a trace, so the text is checked."""
    i = 0
    while i < len(raw):
        c = raw[i]
        if c == "\\":
            i += 2
            continue
        if c == "(" and raw[i + 1:i + 2] == "?" and raw[i + 2:i + 3] != ":":
            return True
        i += 1
    return False


def safe_pattern(raw):
    """The compiled case-insensitive regex of a plugin's `patterns` entry, or None when it is not on the allowlist.

    Patterns recognise diagnostic and plan formats a phrase list cannot ("TS2322", "Seq Scan on"). The guard
    parses the pattern and accepts only the shapes `_pattern_ok` lists; a pattern longer than 100 characters,
    one that sets inline flags (`(?x)`, `(?s)`), or one that fails to parse is rejected. It runs against at
    most 500 characters of a request."""
    if _rparse is None or not isinstance(raw, str) or not raw.strip() or len(raw) > PATTERN_CAP or _extension_group(raw):
        return None
    try:
        parsed = _rparse.parse(raw, re.I)
        if parsed.state.flags & ~(re.I | re.U) or not _pattern_ok(parsed, {"repeats": 0, "open": 0}):
            return None
        return re.compile(raw, re.I)
    except Exception:  # a pattern that does not parse, or is too deep, is not usable
        return None


def pattern_list(v):
    """[(compiled regex, why)] from entries that are a pattern string or {"re": ..., "why": ...}."""
    out = []
    for x in v if isinstance(v, list) else []:
        src, why = (x.get("re"), x.get("why")) if isinstance(x, dict) else (x, None)
        rx = safe_pattern(src)
        if rx:
            out.append((rx, clean(why, 60) or "a diagnostic format of this domain"))
        if len(out) >= MAX_PATTERNS:
            break
    return out


def normalize_discovery(raw):
    """The discovery block as lists of strings plus its patterns, or None when it holds nothing usable.

    `terms` is the vocabulary tier: names a person types when the work is in this domain (an API, a tool, a
    diagnostic, a setting) that no ordinary request uses. One counts a little and two together count like a
    strong phrase. `weak` holds the ambiguous words that need other evidence."""
    if not isinstance(raw, dict):
        return None
    caps = {"intents": 200, "negatives": 200, "strong": 60, "weak": 60, "stack": 80}
    d = {k: str_list(raw.get(k), caps[k]) for k in caps}
    d["patterns"] = pattern_list(raw.get("patterns"))
    d["terms"] = str_list(raw.get("terms"), 60, 200)
    if not d["intents"] and not d["strong"] and not d["patterns"] and not d["terms"]:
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


def my_uid():
    try:
        return os.getuid()
    except AttributeError:
        return None


def read_user_json(path, limit=MAX_BYTES):
    """(data, ok) for a settings file the person owns. A symlink is followed when its target is a regular
    file owned by the current user. A missing file is (None, True); one that exists and cannot be used
    (not a regular file, someone else's, unreadable, not a JSON object) is (None, False)."""
    if not os.path.lexists(path):
        return None, True
    try:
        with open(path, "rb") as fh:
            st = os.fstat(fh.fileno())
            uid = my_uid()
            if not stat.S_ISREG(st.st_mode) or (uid is not None and st.st_uid != uid):
                return None, False
            data = json.loads(fh.read(limit).decode("utf-8", "replace"))
    except (OSError, ValueError):
        return None, False
    return (data, True) if isinstance(data, dict) else (None, False)


def load_candidate(root, plugin):
    """A candidate from specialist.json or discovery.json at the plugin root, else None.

    The plugin name must be a plain name. Label, domain and covers are cut to 80, 80 and 200
    characters and every phrase to 60 before any of it can appear in a note.
    """
    if not NAME_RE.fullmatch(plugin or ""):
        return None
    spec = read_json(os.path.join(root, "specialist.json"))
    disc = None
    head = None
    paths = []
    if isinstance(spec, dict):
        disc = normalize_discovery(spec.get("discovery"))
        head = spec
        trig = spec.get("triggers")
        if isinstance(trig, dict):
            paths = str_list(trig.get("paths"), 120)
    if disc is None:
        alt = read_json(os.path.join(root, "discovery.json"))
        if isinstance(alt, dict):
            disc = normalize_discovery(alt.get("discovery", alt))
            head = alt
    if disc is None or not isinstance(head, dict):
        return None
    name = lambda k, d, cap: clean(head.get(k), cap) or d
    return {"plugin": plugin, "domain": name("domain", plugin, 80), "label": name("label", plugin, 80),
            "covers": name("covers", "", 200), "root": root, "paths": paths, **disc}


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
    docs = [tokens(g) for g in GENERIC + CHATTER]
    for c in cands:
        docs += [tokens(s) for s in c["intents"] + c["negatives"]]
    return Corpus(docs)


def prepare(cands):
    """Vectorise every intent, negative and generic request once."""
    corpus = build_corpus(cands)
    prepared = {"corpus": corpus, "generic": [corpus.vec(tokens(g)) for g in GENERIC + CHATTER],
                "chatter": [corpus.vec(tokens(g)) for g in CHATTER],
                "chores": [corpus.vec(tokens(g)) for g in GENERIC], "by": {}}
    for c in cands:
        prepared["by"][c["plugin"]] = {
            "intents": [(s, corpus.vec(tokens(s))) for s in c["intents"]],
            "negatives": [(s, corpus.vec(tokens(s))) for s in c["negatives"]],
        }
    return prepared


def similarity(chunks, cand, prepared, mask=frozenset()):
    """(strength 0..1, best intent, negative-dominant, whole-dominant) from the nearest-neighbour margin.

    Each chunk of the prompt is compared with the plugin's intents and with its negatives plus the
    generic requests. A chunk nearer to a negative than to any intent adds no strength and marks
    the prompt negative-dominant, which weakens the phrase and term evidence too. Tokens in `mask` are
    left out, so a caller can ask how similar the rest of a text is once its strong phrases are removed.
    """
    corpus = prepared["corpus"]
    mine = prepared["by"][cand["plugin"]]
    best, best_intent, dominant, whole = 0.0, "", False, False
    for i, chunk in enumerate(chunks):
        q = corpus.vec([t for t in tokens(chunk) if t not in mask])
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
            whole = whole or i == 0
            continue
        if pos <= 0:
            continue
        strength = min(1.0, pos / 0.55) * (1.0 - (neg / pos) ** 2)
        if strength > best:
            best, best_intent = strength, intent
    return best, best_intent, dominant, whole


def mentioned_files(text):
    text = (text or "")[:4000]
    out, seen = [], set()
    for m in re.finditer(r"[A-Za-z0-9_.@~-][A-Za-z0-9_.@~/-]*", text):
        t = m.group(0).strip(".,;:")
        if len(t) < 3:
            continue
        if "/" in t or re.search(r"\.[A-Za-z0-9]{1,8}$", t):
            if "://" in text[max(0, m.start() - 3):m.start() + 3]:
                continue
            if t not in seen:
                seen.add(t)
                out.append(t.lstrip("./") if t.startswith("./") else t)
                if len(out) >= 20:
                    break
    return out


# A small edit to wording or presentation (fix a typo, change a title, add a comment) names a technology
# without needing its help. The classifier is an edit verb plus a small-scope object. Such a request keeps
# its match only with strong domain evidence beyond the bare technology name: a diagnostic pattern, two
# multi-word domain phrases, or one beside a sign of trouble ("the typo that makes the query slow").
EDIT_VERBS = frozenset(tokens("fix change edit update rename reword rephrase correct tweak add remove delete replace "
                              "write make adjust shorten lengthen proofread polish revise swap", keep_stop=True))
SMALL_OBJECTS = frozenset(tokens("typo spelling grammar wording capitalisation capitalization tagline blurb tooltip "
                                 "placeholder docstring readme changelog sentence paragraph banner footer caption "
                                 "headline punctuation"))
# nouns that are small-scope in a page or a doc and structural in a schema or a codebase
SOFT_OBJECTS = frozenset(tokens("text label title comment copy heading wording description name"))
STRUCTURAL = frozenset(tokens("column table field index schema type migration row constraint relation collection"))
TROUBLE = frozenset(tokens("slow fail failing broken wrong hang hung deadlock timeout leak crash bug exception "
                           "regress bottleneck latency stuck freeze unreachable throttle spike exhaust"))
CHORE_DAMPING = 0.3


def is_chore(ptoks, pall):
    """True when the request reads as a small wording or presentation edit. `pall` keeps the stop words, so
    a verb such as "make" is still seen."""
    t = set(ptoks)
    if not (EDIT_VERBS & set(pall)):
        return False
    return bool(SMALL_OBJECTS & t) or (bool(SOFT_OBJECTS & t) and not (STRUCTURAL & t))


# Words that mark a request as writing or presentation work (a badge, a blog post, page copy). A technology
# named in such a request is the subject of the text, not a design question, so a lone mention counts for less.
COPY_CUES = frozenset(tokens("readme badge blog announce announcement hero tagline headline newsletter changelog "
                             "logo caption tweet linkedin slogan copywriting"))
COPY_DAMPING = 0.4

CONTEXT_WEIGHT = 0.6  # what a recent turn about the same domain adds to an ambiguous follow-up


TERM_WEIGHT = (0.0, 0.35, 0.62, 0.75, 0.85)


def score(prompt, cand, prepared, stack_hits=None, files=None, context=False, chore_check=True):
    """(confidence 0..1, reason, parts) of a prompt against one candidate.

    `context` is True when a recent turn of this session was about the candidate's domain. It lets weak
    terms count and adds evidence to a follow-up that holds one of the domain's weak (ambiguous) terms and
    is not nearer to a negative; a prompt with no such term gets nothing from it."""
    prompt = (prompt or "")[:2000]
    ptoks, pall = tokens(prompt), tokens(prompt, keep_stop=True)
    # a chunk of one word has no context, so it never counts as similar to an intent
    chunks = [c for c in [prompt] + [s for s in sentences(prompt) if s != prompt] if len(tokens(c)) >= 2]
    a, intent, killed, whole_neg = similarity(chunks, cand, prepared)

    strong, seen = [], []
    for ph in cand["strong"]:
        if phrase_hit(ptoks, ph, pall):
            wt = set(tokens(ph))
            if not any(wt <= s for s in seen):
                seen = [s for s in seen if not s <= wt]
                seen.append(wt)
                strong.append(ph)
    head = prompt[:PATTERN_INPUT]
    shapes = [why for rx, why in cand.get("patterns", []) if rx.search(head)]
    n_strong = len(strong) + len(shapes)
    s = 0.0 if not n_strong else min(1.0, 0.65 + 0.15 * (n_strong - 1))
    if killed:
        s *= 0.45 if n_strong < 2 else 0.8
    elif n_strong == 1 and not shapes and a < 0.3 and COPY_CUES & set(ptoks):
        s *= COPY_DAMPING

    terms, tsets = [], []
    for t in cand.get("terms", []):
        if phrase_hit(ptoks, t, pall):
            wt = set(tokens(t))
            if not any(wt <= x for x in seen + tsets):
                tsets.append(wt)
                terms.append(t)
    tw = TERM_WEIGHT[min(len(terms), len(TERM_WEIGHT) - 1)]
    if killed:
        tw *= 0.6

    weak_hits = [w for w in cand["weak"] if phrase_hit(ptoks, w, pall)]
    weak = weak_hits
    stack_hits = stack_hits or []
    st = 0.12 if stack_hits else 0.0

    fhits = []
    globs = cand["stack"] + cand.get("paths", [])
    for f in (files if files is not None else mentioned_files(prompt)):
        base = f.replace("\\", "/")
        if any(glob_re(g).match(base) or glob_re(g).match("x/" + base) for g in globs):
            fhits.append(f)
    fs = 0.45 if fhits else 0.0

    footing = bool(weak_hits)
    cx = CONTEXT_WEIGHT if context and footing and not killed else 0.0
    support = a >= 0.15 or s > 0 or tw > 0 or fs > 0 or st > 0 or cx > 0
    w = min(0.2, 0.1 * len(weak)) if support and weak and not killed else 0.0

    # a small wording edit keeps its match only with strong evidence beyond a bare technology name
    chore = chore_check and is_chore(ptoks, pall)
    if chore:
        domain = [p for p in strong if len(tokens(p)) >= 2]
        trouble = bool(TROUBLE & set(ptoks))
        keep = bool(shapes) or len(domain) >= 2 or ((domain or terms) and trouble)
        chore = not keep

    parts = {"similarity": round(a, 3), "strong": strong, "terms": terms, "chore": chore, "patterns": shapes, "weak": weak if w else [],
             "weakHits": weak_hits, "stack": stack_hits[:3], "files": fhits[:3], "negative": killed,
             "whole_negative": whole_neg, "context": cx > 0}
    conf = (1.0 - (1.0 - 0.85 * a) * (1.0 - s) * (1.0 - tw) * (1.0 - w) * (1.0 - fs) * (1.0 - cx)
            * (1.0 - (st if (a > 0.1 or s or w or tw) else 0.0)))
    if killed and not n_strong:
        conf *= 0.6
    if chore:
        conf *= CHORE_DAMPING
    conf = round(max(0.0, min(1.0, conf)), 3)

    bits = []
    if strong:
        bits.append("mentions " + ", ".join('"%s"' % x for x in strong[:3]))
    if shapes:
        bits.append("looks like " + ", ".join(shapes[:2]))
    if terms:
        bits.append("uses " + ", ".join('"%s"' % x for x in terms[:3]))
    if fhits:
        bits.append("names " + ", ".join(fhits[:2]))
    if intent and a >= 0.35:
        bits.append('reads like "%s"' % intent[:70])
    if weak and w:
        bits.append("with " + ", ".join('"%s"' % x for x in weak[:2]))
    if cx:
        bits.append("follows a recent %s question" % cand["domain"])
    if stack_hits and st:
        bits.append("repo has " + ", ".join(stack_hits[:2]))
    reason = "; ".join(bits) if bits else "weak match"
    return conf, reason, parts


SIM_SIGNAL = 0.7  # strength of a similarity, without the strong phrases' own words, that counts as a signal for a document


def doc_chunks(text, max_chunks=60, max_lines=8, max_chars=1500):
    """Paragraphs of a text, long ones cut into runs of a few lines, so a diff has paragraphs too."""
    out = []
    for para in re.split(r"\n\s*\n", text):
        lines = [ln.strip() for ln in para.splitlines() if ln.strip()]
        for i in range(0, len(lines), max_lines):
            out.append("\n".join(lines[i:i + max_lines])[:max_chars])
            if len(out) >= max_chunks:
                return out
    return out


def score_document(text, cand, prepared, stack_hits=None):
    """(confidence, reason, signals) of a long text (a design file, a diff) against a candidate.

    A paragraph is scored as a prompt and counts only when at least two independent signals support
    it and no negative dominates the paragraph as a whole: two distinct strong phrases, or one strong phrase and a
    similarity to an intent (or a stack hit). One strong word alone, or similarity alone, scores
    (0.0, "", 0), so a design that mentions an "LLM call" once does not pull in a specialist.
    """
    text = (text or "")[:60000]
    best, reason, sig = 0.0, "", 0
    for chunk in doc_chunks(text):
        c, r, parts = score(chunk, cand, prepared, stack_hits, files=[], chore_check=False)
        if parts["whole_negative"]:
            continue
        n = len(parts["strong"]) + len(parts["patterns"]) + (1 if parts["stack"] else 0)
        if n:
            # similarity is another signal only when it holds without the strong phrases' own words
            masked = {t for ph in parts["strong"] for t in tokens(ph)}
            parts_chunks = [x for x in [chunk] + [t for t in sentences(chunk) if t != chunk] if len([w for w in tokens(x) if w not in masked]) >= 2]
            if similarity(parts_chunks, cand, prepared, masked)[0] >= SIM_SIGNAL:
                n += 1
        if n < 2:
            continue
        if c > best:
            best, reason, sig = c, r, n
    return round(best, 3), reason, sig


def is_chatter(prompt, prepared):
    """True when a prompt is an acknowledgement or a go-ahead and nothing else."""
    q = prepared["corpus"].vec(tokens((prompt or "")[:300]))
    return bool(q) and max([cosine(q, v) for v in prepared["chatter"]] + [0.0]) >= 0.5


CHORE_SIM = 0.2


def is_ordinary_chore(prompt, prepared):
    """True when a prompt reads like an ordinary coding chore (a button, a rename, a typo): a clear signal
    that the subject is not a specialist domain."""
    q = prepared["corpus"].vec(tokens((prompt or "")[:300]))
    return bool(q) and max([cosine(q, v) for v in prepared["chores"]] + [0.0]) >= CHORE_SIM


def rank(prompt, cands, stack_by_plugin=None, floor=0.0, context=None, prepared=None):
    """Candidates ranked by confidence, each with its reason, best first.

    `context` is the set of plugin names whose domain a recent turn of the session was about."""
    if not cands:
        return []
    prepared = prepared or prepare(cands)
    files = mentioned_files((prompt or "")[:4000])
    out = []
    for c in cands:
        conf, reason, parts = score(prompt, c, prepared, (stack_by_plugin or {}).get(c["plugin"]), files,
                                    context=c["plugin"] in (context or ()))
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



WORK_REPO = None
WORK_LAUNCH = None  # the directory the hook or the command was started in; it can sit inside WORK_REPO


def safe_env_path(name, resolve=True):
    """An env override resolved with realpath, or None when unset or when it resolves inside the repo
    being worked on: a cloned repo's project settings can set env, so it cannot choose what is trusted.
    With resolve=False the path is returned as given (made absolute) so the caller can still see a link."""
    raw = os.environ.get(name)
    if not raw:
        return None
    real = os.path.realpath(raw)
    repo = WORK_REPO or find_repo(None)
    repo = os.path.realpath(repo)
    if real == repo or real.startswith(repo.rstrip(os.sep) + os.sep):
        return None
    return real if resolve else os.path.abspath(raw)


def claude_home():
    return (safe_env_path("PRO_DEV_CLAUDE_HOME") or safe_env_path("CLAUDE_CONFIG_DIR")
            or os.path.join(os.path.expanduser("~"), ".claude"))


def plugins_root():
    return safe_env_path("PRO_DEV_PLUGINS_ROOT") or os.path.join(claude_home(), "plugins")


def is_under(path, ancestor):
    return path == ancestor or path.startswith(ancestor.rstrip(os.sep) + os.sep)


def project_roots(repo, launch=None):
    """The folders an install record can name to belong to this project, as real paths.

    They are the project root (the nearest folder holding `.git`), the main checkout when this is a linked
    worktree and the directory the session was launched in, because Claude Code may record `projectPath`
    and read project settings for a launch directory such as a monorepo subfolder. A nested independent
    repository has its own root, so the folder above it is not one of its roots and it is not one of the
    folder's; a sibling subfolder is not a root either."""
    real = os.path.realpath(repo)
    roots = [real, os.path.realpath(main_checkout(real))]
    start = launch or WORK_LAUNCH
    if start:
        roots.append(os.path.realpath(start))
    return list(dict.fromkeys(roots))


def covers(entry, roots):
    """True when an install record belongs to this project. A user-scope record counts everywhere. A project
    or local record counts only when its projectPath resolves to one of `roots` exactly: a record for a parent
    folder, a sibling, a nested repository or a worktree of this repository does not leak in."""
    if entry.get("scope") == "user":
        return True
    pp = entry.get("projectPath")
    if not isinstance(pp, str) or not pp:
        return False
    return os.path.realpath(pp) in roots


def enabled_map(repo, launch=None):
    """(merged enabledPlugins, ok) from user, project and local settings. An explicit false in any of them wins:
    a plugin the person switched off anywhere is never suggested or named as active.

    ok is False when a settings file exists and cannot be read, in which case a plugin may be switched
    off in it and nobody should be told to install or use one."""
    bases = project_roots(repo, launch)[::-1]  # the launch directory last, so it is read like the project's own
    paths = [os.path.join(claude_home(), "settings.json")]
    paths += [os.path.join(b, ".claude", "settings.json") for b in bases]
    paths += [os.path.join(b, ".claude", "settings.local.json") for b in bases]
    merged, ok = {}, True
    for p in paths:
        data, readable = read_user_json(p, 4 * MAX_BYTES)
        ok = ok and readable
        ep = data.get("enabledPlugins") if isinstance(data, dict) else None
        if isinstance(ep, dict):
            for k, v in ep.items():
                if isinstance(v, bool):
                    merged[k] = False if merged.get(k) is False else v
    return merged, ok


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
        if mkt == MARKET and NAME_RE.fullmatch(name) and isinstance(val, dict):
            out[name] = {"enabled": val.get("enabled", True) is not False, "root": None, "version": ""}
    return out


def installs(repo, launch=None):
    """{"source", "known", "settingsOk", "installed": {plugin: {enabled, root, version}}, "off": set}.

    `known` is False when the host's install records could not be read, in which case nobody should
    be told a plugin is missing. `settingsOk` is False when a settings file could not be read, in which
    case every plugin may be switched off. `off` holds plugins explicitly disabled in settings,
    installed or not.
    """
    if host() == "codex":
        found = codex_installs()
        if found is None:
            return {"source": "none", "known": False, "settingsOk": True, "installed": {}, "off": set()}
        return {"source": "codex-config", "known": True, "settingsOk": True, "installed": found,
                "off": {n for n, v in found.items() if not v["enabled"]}}
    data = read_json(os.path.join(plugins_root(), "installed_plugins.json"), 4 * MAX_BYTES)
    plugins = data.get("plugins") if isinstance(data, dict) else None
    if not isinstance(plugins, dict):
        return {"source": "none", "known": False, "settingsOk": True, "installed": {}, "off": set()}
    roots = project_roots(repo, launch)
    flags, settings_ok = enabled_map(repo, launch)
    inst = {}
    # a plugin switched off in settings is off whether or not it has an install record here
    off = {k.partition("@")[0] for k, v in flags.items() if v is False and k.partition("@")[2] == MARKET}
    for key, recs in plugins.items():
        name, _, mkt = key.partition("@")
        if mkt != MARKET or not NAME_RE.fullmatch(name):
            continue
        for r in recs if isinstance(recs, list) else []:
            if isinstance(r, dict) and covers(r, roots) and name not in inst:
                ip = r.get("installPath")
                inst[name] = {"enabled": flags.get(key) is not False, "version": str(r.get("version") or ""),
                              "root": os.path.realpath(ip) if isinstance(ip, str) and ip else None}
    return {"source": "installed-json", "known": True, "settingsOk": settings_ok, "installed": inst, "off": off}


def is_catalog(base):
    mp = read_json(os.path.join(base, ".claude-plugin", "marketplace.json"))
    return isinstance(mp, dict) and mp.get("name") == MARKET and os.path.isdir(os.path.join(base, "plugins"))


def catalog_base(repo=None):
    """The marketplace checkout holding plugins/, or None.

    Tried in order: PRO_DEV_DISCOVERY_CATALOG (the only one tried when it is set), the install location
    the host recorded for this marketplace, the checkout this script sits in and the Codex marketplace
    folder. The repository being worked on is never a catalog; `repo` is accepted and ignored.
    """
    if os.environ.get("PRO_DEV_DISCOVERY_CATALOG"):
        env = safe_env_path("PRO_DEV_DISCOVERY_CATALOG")
        if env:
            return env if is_catalog(env) else None
    tries = []
    km = read_json(os.path.join(plugins_root(), "known_marketplaces.json"))
    ent = km.get(MARKET) if isinstance(km, dict) else None
    loc = ent.get("installLocation") if isinstance(ent, dict) else None
    if isinstance(loc, str) and loc:
        tries.append(loc)
    here = os.path.dirname(os.path.abspath(__file__))
    tries.append(os.path.normpath(os.path.join(here, "..", "..", "..")))
    tries.append(os.path.join(os.path.expanduser("~"), ".codex", "marketplaces", MARKET))
    for base in tries:
        if is_catalog(base):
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
        if not NAME_RE.fullmatch(n):
            continue
        root = os.path.join(pdir, n)
        if os.path.isdir(root) and not os.path.islink(root):
            c = load_candidate(root, n)
            if c:
                out.append(c)
    return out, True


def candidates(repo, inst=None):
    """Every candidate with its status: installed, disabled or available (plus the install facts).

    When a settings file could not be read every plugin counts as possibly disabled."""
    inst = inst or installs(repo)
    cat, found = catalog_candidates(repo)
    by = {c["plugin"]: c for c in cat}
    for name, rec in inst["installed"].items():
        if NAME_RE.fullmatch(name) and name not in by and rec.get("root"):
            c = load_candidate(rec["root"], name)
            if c:
                by[name] = c
    out = []
    for name in sorted(by):
        c = dict(by[name])
        rec = inst["installed"].get(name)
        if name in inst["off"] or (rec and not rec["enabled"]) or not inst.get("settingsOk", True):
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
        if not NAME_RE.fullmatch(n):
            continue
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
    """The private state folder, or None. It must be a real folder (not a link) owned by the current
    user with no group or world access; anything else leaves the hook silent."""
    d = safe_env_path("PRO_DEV_DISCOVERY_STATE", resolve=False) or os.path.join(tempfile.gettempdir(), "pro-dev-discovery-%s" % _uid())
    try:
        os.makedirs(d, mode=0o700, exist_ok=True)
        st = os.lstat(d)
    except OSError:
        return None
    uid = my_uid()
    if not stat.S_ISDIR(st.st_mode) or (uid is not None and (st.st_uid != uid or st.st_mode & 0o077)):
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


def stack_budget():
    try:
        v = float((os.environ.get("PRO_DEV_DISCOVERY_STACK_BUDGET") or "").strip())
    except ValueError:
        return 0.08
    return v if v >= 0 else 0.08


def stack_matches(repo, cands, budget=None):
    """{plugin: [globs present in the repo]}, cached per repo, HEAD and index time in the state folder.

    A prompt may spend `budget` seconds on globs. What it computed is always saved and marked partial,
    so the next prompt finishes the rest; a glob not computed yet counts as absent."""
    budget = stack_budget() if budget is None else budget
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
        g = c.get("globs") if isinstance(c, dict) else None
        if isinstance(g, dict):
            cache = {k: bool(v) for k, v in g.items() if isinstance(k, str)}
    missing = [g for g in sorted(wanted) if g not in cache]
    if missing:
        files = repo_files(repo)
        t0 = time.monotonic()
        for g in missing:
            rx = glob_re(g)
            cache[g] = any(rx.match(f) for f in files)
            if time.monotonic() - t0 > budget:
                break
        if path:
            write_json_atomic(path, {"globs": cache, "partial": any(g not in cache for g in wanted)})
    return {c["plugin"]: [g for g in c["stack"] if cache.get(g)] for c in cands}


def write_json_atomic(path, data):
    """Write JSON through a private temp file in the same folder, then rename it over path."""
    tmp = None
    try:
        fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), prefix=".tmp-")
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh)
        os.replace(tmp, path)
        return True
    except (OSError, ValueError, TypeError):
        if tmp:
            try:
                os.unlink(tmp)
            except OSError:
                pass
        return False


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
    """(enabled, declined set) from `.claude/pro-dev.json` under `discovery`.

    A config that exists and cannot be read or parsed disables discovery: the person may have declined
    plugins in it and nobody can tell which."""
    data, malformed = read_config(repo)
    if malformed:
        return False, set()
    d = data.get("discovery")
    if not isinstance(d, dict):
        return True, set()
    declined = {x for x in d.get("declined", []) if isinstance(x, str)} if isinstance(d.get("declined"), list) else set()
    return d.get("enabled") is not False, declined


def set_declined(repo, plugin, undo=False):
    """Record or remove a decline. Returns (changed, message). Writes nothing on an unsafe or bad file."""
    if not NAME_RE.fullmatch(plugin or ""):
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


def _count(v, lo=0, hi=1000):
    """An int in [lo, hi] from a config value, else None. A bool is not a number here."""
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != int(v):
        return None
    return int(v) if lo <= v <= hi else None


def discovery_settings(repo):
    """{"max": int|None, "notes": int|None, "window": int|None} from `discovery` in `.claude/pro-dev.json`.

    `max` caps the suggestions of one session (no cap when absent). `notes` and `window` set the noise
    budget: at most that many notes in any run of that many prompts. A missing or bad value is None, so the
    caller's default applies."""
    data, malformed = read_config(repo)
    d = {} if malformed else data.get("discovery")
    d = d if isinstance(d, dict) else {}
    b = d.get("budget") if isinstance(d.get("budget"), dict) else {}
    return {"max": _count(d.get("maxPerSession")), "notes": _count(b.get("notes")), "window": _count(b.get("window"), 1)}


SESSION_KEY_RE = re.compile(r"[0-9a-f]{16}")


def session_key(repo, sid):
    return digest(sid or "", repo)


def dismiss(repo, plugin, key):
    """A personal "not now": the plugin is not suggested again in this session and its pending note for the
    session is dropped. Private state only; nothing is written into the project. Returns (changed, message)."""
    if not NAME_RE.fullmatch(plugin or ""):
        return False, "not a plugin name: %r" % plugin
    if not SESSION_KEY_RE.fullmatch(key or ""):
        return False, "not a session key: %r" % key
    sd = state_dir()
    if not sd:
        return False, "no private state folder is available; nothing was recorded"
    path = os.path.join(sd, "session-%s.json" % key)
    state = read_json(path)
    state = state if isinstance(state, dict) else {}
    dismissed = state.get("dismissed") if isinstance(state.get("dismissed"), dict) else {}
    dismissed[plugin] = time.time()
    state["dismissed"] = dismissed
    ok = write_json_atomic(path, state)
    pend = os.path.join(sd, "pending-%s-%s.json" % (digest(repo), plugin))
    raw = read_json(pend)
    if isinstance(raw, dict) and isinstance(raw.get("entries"), list):
        left = [e for e in raw["entries"] if not (isinstance(e, dict) and e.get("key") == key)]
        if len(left) != len(raw["entries"]):
            if left:
                write_json_atomic(pend, {"plugin": plugin, "entries": left})
            else:
                try:
                    os.unlink(pend)
                except OSError:
                    pass
    return ok, ("%s will not be suggested again in this session; nothing was written to the project" % plugin) if ok else "could not record the choice"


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
            "settings": "ok" if inst.get("settingsOk", True) else "unreadable",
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
            "results": res, "settings": "ok" if inst.get("settingsOk", True) else "unreadable",
            "activation": activation_note()}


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
    if out.get("settings") == "unreadable":
        lines.append("A settings file could not be read, so every plugin is treated as possibly disabled.")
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
    if out.get("settings") == "unreadable":
        lines.append("A settings file could not be read, so every plugin is treated as possibly disabled.")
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
    n = sub.add_parser("dismiss")
    n.add_argument("plugin")
    n.add_argument("--session", required=True)
    n.add_argument("--repo", default=None)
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
    global WORK_REPO, WORK_LAUNCH
    WORK_REPO = repo
    WORK_LAUNCH = os.path.realpath(a.repo or os.getcwd())
    if a.cmd == "decline":
        changed, msg = set_declined(repo, a.plugin, a.undo)
        print(msg)
        return 0
    if a.cmd == "dismiss":
        changed, msg = dismiss(repo, a.plugin, a.session)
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
