#!/usr/bin/env python3
"""UserPromptSubmit hook - notice when a prompt needs a specialist plugin that is not installed.

Continuous capability discovery: the marketplace holds specialist plugins (database, Azure,
architecture and others) that a project installs when the work calls for them. Nobody knows
a plugin exists until they need it. This hook scores each prompt against the `discovery` block of
every plugin (`capability_match.py`). Above a high confidence floor it adds one short factual
note to the prompt's context:

  - the plugin is available but not installed in this project: which plugin, why, the exact
    install command, what activates it and that the person is asked once first
  - the plugin was active when the session started and the confidence is very high: one line
    naming its most relevant skill
  - the plugin was suggested earlier in this session and has been installed since: one line saying it
    is installed, that it becomes active after /reload-plugins (Claude Code) or in a new session
    (Codex) and that the earlier request can resume then
  - the plugin was suggested in an earlier session and this session started with it installed: one
    line saying it is active and the earlier request can resume

It never installs anything and never blocks. It makes no network call, runs no model and never runs
`claude`. Silent no-op when: discovery is switched off, the prompt is a bare slash command, nothing
clears the floor, the install records cannot be read or anything at all goes wrong. Exit 0 always.

An install record does not mean a plugin is active: a plugin installed after the session started is
not active in it. The hook stores which plugins were installed and enabled when it first saw the
session and names a skill only for those.

Rules that keep it quiet: a disabled plugin is never suggested (and when a settings file cannot be
read every plugin counts as possibly disabled); a config file that cannot be parsed turns discovery
off; a plugin declined in this project (`.claude/pro-dev.json`, `discovery.declined`) is never
suggested again; a plugin the person waved off for now (`dismiss`, private state) is not suggested
again in that session; each plugin is suggested at most once per session, so every topic gets its own
note and a topic that comes back does not repeat; at most one suggestion block per prompt; a noise
budget allows at most 3 notes in any run of 6 prompts and there is no fixed cap per session; only the
best match is considered and it must lead the next one by a margin.

Short-lived session context: for the last few prompts the hook remembers which plugin domain the
conversation was about (a plugin id and a turn number, never the prompt text), so an ambiguous follow-up
such as "should we partition it by customer or month?" can resolve to that domain. The memory expires
after a few turns and is cleared when a prompt clearly changes the subject. It lives in the private
state folder and nothing reads a transcript.

Off switches:
    PRO_DEV_DISCOVERY_DISABLED   1/true/yes turns the hook off
    .claude/pro-dev.json         {"discovery": {"enabled": false}}
Tuning (environment, each also settable under `discovery` in .claude/pro-dev.json):
    PRO_DEV_DISCOVERY_MAX        hard cap on suggestions per session (default none)  | maxPerSession
    PRO_DEV_DISCOVERY_NOTES      notes allowed in one window of prompts (default 3)   | budget.notes
    PRO_DEV_DISCOVERY_WINDOW     the window, in prompts (default 6)                   | budget.window
    PRO_DEV_DISCOVERY_MIN        confidence floor for an install note (default 0.62)
State lives in a private folder in the temp folder (real folder, owned by the user, mode 700; the hook
is silent otherwise), per session and per repository. Nothing is stored in the repository. One pending
note per repository and plugin holds an entry for each session that suggested it.
"""
from __future__ import annotations

import importlib.util
import json
import os
import sys
import tempfile
import time

TRUTHY = {"1", "true", "yes"}
MIN_CHARS = 15
MIN_TOKENS = 2
MARGIN = 0.05
DEFAULT_NOTES = 3
DEFAULT_WINDOW = 6
CONTEXT_TURNS = 3
DOMAIN_MIN = 0.5
MAX_NOTE_TURNS = 50
PENDING_TTL = 24 * 3600
MAX_ENTRIES = 5


def _load(name):
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), name)
    spec = importlib.util.spec_from_file_location("pro_dev_" + name[:-3].replace("-", "_"), path)
    if spec is None or spec.loader is None:
        return None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def env_number(name, fallback):
    try:
        v = float((os.environ.get(name) or "").strip())
    except ValueError:
        return fallback
    return v if v >= 0 else fallback


def env_count(name, config_value, fallback, lo=0):
    """An integer from the environment, else the config value, else the fallback (which may be None)."""
    raw = (os.environ.get(name) or "").strip()
    if raw:
        try:
            v = int(float(raw))  # a fraction floors: 2.5 is 2
            if v >= lo:
                return v
        except (ValueError, OverflowError):
            pass
    return config_value if config_value is not None and config_value >= lo else fallback


def disabled():
    return (os.environ.get("PRO_DEV_DISCOVERY_DISABLED") or "").strip().lower() in TRUTHY


def read_payload():
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw) if raw and raw.strip() else {}
    except Exception:
        return {}
    return payload if isinstance(payload, dict) else {}


def load_json(path):
    try:
        with open(path, "r", encoding="utf-8") as fh:
            v = json.load(fh)
        return v if isinstance(v, dict) else {}
    except (OSError, ValueError):
        return {}


def save_json(path, data):
    tmp = None
    try:
        fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), prefix=".tmp-")
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh)
        os.replace(tmp, path)
    except (OSError, ValueError, TypeError):
        if tmp:
            try:
                os.unlink(tmp)
            except OSError:
                pass


def excerpt(cm, text, cap=140):
    """The start of a request as one plain line, with no backticks, control characters or double quotes."""
    return cm.clean(text[:2000], cap).replace('"', "'")


def pending_name(repo_key, plugin):
    return "pending-%s-%s.json" % (repo_key, plugin)


def read_pending(cm, path, plugin, now):
    """The entries of a pending note that are still fresh: {session, key, excerpt, ts, noted}, oldest first."""
    raw = load_json(path)
    entries = raw.get("entries") if raw.get("plugin") == plugin and isinstance(raw.get("entries"), list) else []
    out = []
    for e in entries:
        if not isinstance(e, dict) or not isinstance(e.get("session"), str):
            continue
        try:
            ts = float(e.get("ts") or 0)
        except (TypeError, ValueError):
            continue
        if now - ts > PENDING_TTL:
            continue
        entry = {"session": e["session"][:200], "excerpt": excerpt(cm, e.get("excerpt") if isinstance(e.get("excerpt"), str) else ""),
                 "ts": ts, "noted": e.get("noted") is True}
        if isinstance(e.get("key"), str) and cm.SESSION_KEY_RE.fullmatch(e["key"]):
            entry["key"] = e["key"]  # lets `dismiss` find this session's entry; kept when another session rewrites the file
        out.append(entry)
    return out[-MAX_ENTRIES:]


def unlink(path):
    try:
        os.unlink(path)
    except OSError:
        pass


def install_note(cm, cand, hit, script, key):
    host = cm.host()
    cmd = cm.install_command(cand["plugin"], host)
    reload_phrase = "start a new Codex session" if host == "codex" else "run /reload-plugins"
    return "\n".join([
        "Capability note from pro-core, generated automatically from the request and the repository. It can be wrong; it does not apply if the request is not about this.",
        "The request looks like %s work (%s)." % (cand["label"], hit["reason"]),
        "The %s plugin from the %s marketplace covers it and is not installed in this project: %s" % (cand["plugin"], cm.MARKET, cand["covers"]),
        "%s: `%s`. %s" % ("Install command (project scope)" if host != "codex" else "Install command", cmd, cm.activation_note(host)),
        "The expected flow: the assistant mentions this in one or two sentences and asks the person once whether to install it. Nothing installs without a yes and the original request continues either way.",
        "After a yes the assistant runs the command, tells the person to %s and carries on with the request. pro-core says on the next prompt that the plugin is installed and when the earlier request can resume." % reload_phrase,
        "After a no or a not now, run `python3 \"%s\" dismiss %s --session %s`: it keeps the plugin quiet for this session and writes nothing to the project." % (script, cand["plugin"], key),
        "Only when the person says not to suggest it for this project, run `python3 \"%s\" decline %s`, which records that in .claude/pro-dev.json for the whole team." % (script, cand["plugin"]),
        "These notes stop with PRO_DEV_DISCOVERY_DISABLED=1 or with discovery.enabled set to false in .claude/pro-dev.json.",
    ])


def installed_note(cand, hit, skill):
    return ("Capability note from pro-core: the %s plugin is installed and enabled in this project and its skill %s:%s fits this request (%s)."
            % (cand["plugin"], cand["plugin"], skill, hit["reason"]))


def resume_note(plugin, entry):
    return ("Capability note from pro-core: the %s plugin is now active in this project. The earlier request (\"%s\") can resume."
            % (plugin, entry.get("excerpt", "")))


def wait_note(cm, plugin, entry):
    """Installed after this session started, so not active in it yet."""
    when = ("in a new Codex session" if cm.host() == "codex"
            else "after the person runs /reload-plugins or starts a new session (the assistant cannot run that command)")
    return ("Capability note from pro-core: the %s plugin is installed in this project but is not active in this session yet. "
            "It becomes active %s. The earlier request (\"%s\") can resume then." % (plugin, when, entry.get("excerpt", "")))


def first_sight(cm, state, inst, now):
    """The session state, created on the first prompt of a session with the plugins active at that moment.

    Records which plugins were installed and enabled when the session was first seen. When the install
    records or a settings file cannot be read the list is empty, so no plugin counts as active."""
    fresh = isinstance(state.get("first_seen"), (int, float)) and now - state["first_seen"] <= PENDING_TTL
    if fresh and isinstance(state.get("started"), list):
        return state, False
    started = []
    if inst["known"] and inst.get("settingsOk", True):
        started = sorted(n for n, r in inst["installed"].items() if r["enabled"] and n not in inst["off"])
    earlier = state.get("dismissed") if isinstance(state.get("dismissed"), dict) else {}  # a "not now" can come first
    return {"first_seen": now, "started": started, "suggested": {}, "nudged": {}, "dismissed": dict(earlier), "turn": 0, "notes": []}, True


def run(payload):
    """The text to add to the prompt's context, or None."""
    if disabled():
        return None
    prompt = payload.get("prompt")
    if not isinstance(prompt, str):
        return None
    stripped = prompt.strip()
    cm = _load("capability_match.py")
    if cm is None:
        return None

    cwd = payload.get("cwd")
    launch = cwd if isinstance(cwd, str) and cwd else os.getcwd()
    repo = cm.find_repo(launch)
    cm.WORK_REPO, cm.WORK_LAUNCH = repo, os.path.realpath(launch)
    enabled, declined = cm.discovery_config(repo)
    if not enabled:
        return None

    sid = payload.get("session_id") if isinstance(payload.get("session_id"), str) else ""
    sd = cm.state_dir()
    if not sd:
        return None
    key = cm.session_key(repo, sid)
    sess_path = os.path.join(sd, "session-%s.json" % key)
    repo_key = cm.digest(repo)
    now = time.time()
    inst = cm.installs(repo)
    state, created = first_sight(cm, load_json(sess_path), inst, now)
    started = {n for n in state["started"] if isinstance(n, str)}
    suggested = state.get("suggested") if isinstance(state.get("suggested"), dict) else {}
    nudged = state.get("nudged") if isinstance(state.get("nudged"), dict) else {}
    dismissed = state.get("dismissed") if isinstance(state.get("dismissed"), dict) else {}
    if created:
        save_json(sess_path, state)

    if not stripped or (stripped.startswith("/") and "\n" not in stripped):
        return None

    turn = state["turn"] = (state["turn"] if isinstance(state.get("turn"), int) and state["turn"] >= 0 else 0) + 1
    note_turns = [t for t in state["notes"] if isinstance(t, int)] if isinstance(state.get("notes"), list) else []
    ctx = state.get("ctx") if isinstance(state.get("ctx"), dict) else {}
    ctx_plugin = ctx.get("plugin") if isinstance(ctx.get("plugin"), str) and isinstance(ctx.get("turn"), int) \
        and 0 <= turn - ctx["turn"] <= CONTEXT_TURNS else None

    pendings = {}
    prefix = "pending-%s-" % repo_key
    try:
        names = sorted(n for n in os.listdir(sd) if n.startswith(prefix) and n.endswith(".json"))[:20]
    except OSError:
        names = []
    for n in names:
        plugin = n[len(prefix):-len(".json")]
        path = os.path.join(sd, n)
        entries = read_pending(cm, path, plugin, now) if cm.NAME_RE.match(plugin) and plugin not in declined else []
        if entries:
            pendings[plugin] = (path, entries)
        else:
            unlink(path)

    trivial = len(stripped) < MIN_CHARS or len(cm.tokens(stripped)) < MIN_TOKENS
    notes = []

    def finish():
        state["notes"] = note_turns[-MAX_NOTE_TURNS:]
        state["suggested"], state["nudged"], state["dismissed"] = suggested, nudged, dismissed
        save_json(sess_path, state)
        return "\n\n".join(notes) if notes else None

    if trivial and not pendings:
        return finish()

    cands, inst, _ = cm.candidates(repo, inst)
    by = {c["plugin"]: c for c in cands}

    for plugin, (path, entries) in sorted(pendings.items()):
        p = by.get(plugin)
        if not p or p["status"] != "installed":
            continue
        mine = [e for e in entries if e["session"] == sid]
        others = [e for e in entries if e["session"] != sid]
        if mine and plugin not in started:
            # installed after this session began: the plugin is not active here until a reload or a new session
            if not mine[-1]["noted"]:
                notes.append(wait_note(cm, plugin, mine[-1]))
                mine[-1]["noted"] = True
                save_json(path, {"plugin": plugin, "entries": entries})
        elif plugin in started:
            notes.append(resume_note(plugin, (others or mine)[-1]))
            unlink(path)

    if not trivial and inst["known"]:
        hits = cm.stack_matches(repo, cands)
        prepared = cm.prepare(cands)
        settings = cm.discovery_settings(repo)
        floor = env_number("PRO_DEV_DISCOVERY_MIN", cm.FLOOR_INSTALL)
        direct = cm.rank(stripped, cands, hits, floor=0.0, prepared=prepared)

        # the subject of this prompt comes from what the prompt says on its own: a clear match sets it and
        # refreshes it, a clear change of subject drops it, a vague follow-up leaves it to expire after a few turns
        d_top = direct[0] if direct else None
        d_second = direct[1]["rank"] if len(direct) > 1 else 0.0
        if d_top and d_top["rank"] - d_second >= MARGIN and d_top["confidence"] >= DOMAIN_MIN:
            state["ctx"] = {"plugin": d_top["plugin"], "turn": turn}
        elif ctx_plugin:
            mine = next((r for r in direct if r["plugin"] == ctx_plugin), None)
            # a coding chore or a request nearer a negative, with none of the domain's own words, is a new subject;
            # an acknowledgement or a vague follow-up is not
            gone = (mine is not None and not mine["parts"]["weakHits"] and not cm.is_chatter(stripped, prepared)
                    and (mine["parts"]["whole_negative"] or cm.is_ordinary_chore(stripped, prepared)))
            if gone:
                state.pop("ctx", None)
        else:
            state.pop("ctx", None)

        # the subject helps an ambiguous follow-up only when no plugin clears the floor on its own
        ranked = direct
        if ctx_plugin and not any(r["confidence"] >= floor for r in direct):
            ranked = cm.rank(stripped, cands, hits, floor=0.0, context={ctx_plugin}, prepared=prepared)
        top = ranked[0] if ranked else None
        second = ranked[1]["rank"] if len(ranked) > 1 else 0.0
        led = bool(top) and top["rank"] - second >= MARGIN

        if led:
            c = by[top["plugin"]]
            cap = env_count("PRO_DEV_DISCOVERY_MAX", settings["max"], None)
            budget = env_count("PRO_DEV_DISCOVERY_NOTES", settings["notes"], DEFAULT_NOTES)
            window = env_count("PRO_DEV_DISCOVERY_WINDOW", settings["window"], DEFAULT_WINDOW, lo=1)
            room = len([t for t in note_turns if 0 <= turn - t < window]) < budget
            if (room and c["status"] == "available" and top["confidence"] >= floor and c["plugin"] not in declined
                    and c["plugin"] not in suggested and c["plugin"] not in dismissed and (cap is None or len(suggested) < cap)):
                notes.append(install_note(cm, c, top, os.path.abspath(cm.__file__), key))
                note_turns.append(turn)
                suggested[c["plugin"]] = now
                path = os.path.join(sd, pending_name(repo_key, c["plugin"]))
                # another session's entry for this plugin is kept; only this session's own is replaced
                entries = [e for e in read_pending(cm, path, c["plugin"], now) if e["session"] != sid]
                entries.append({"session": sid[:200], "key": key, "excerpt": excerpt(cm, stripped), "ts": now, "noted": False})
                save_json(path, {"plugin": c["plugin"], "entries": entries[-MAX_ENTRIES:]})
            elif (room and c["status"] == "installed" and c["plugin"] in started and top["confidence"] >= cm.FLOOR_INSTALLED
                    and c["plugin"] not in nudged):
                skill = cm.best_skill(stripped, c.get("installRoot"))
                if skill:
                    notes.append(installed_note(c, top, skill))
                    note_turns.append(turn)
                    nudged[c["plugin"]] = now
    return finish()


def main():
    text = run(read_payload())
    if text:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "UserPromptSubmit", "additionalContext": text[:9000]}}))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        sys.exit(0)  # a discovery note must never fail a user's prompt
