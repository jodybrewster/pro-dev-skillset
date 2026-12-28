#!/usr/bin/env python3
"""UserPromptSubmit hook - notice when a prompt needs a specialist plugin that is not installed.

Continuous capability discovery: the marketplace holds specialist plugins (database, Azure,
architecture and others) that a project installs when the work calls for them. Nobody knows
a plugin exists until they need it. This hook scores each prompt against the `discovery` block of
every plugin (`capability_match.py`). Above a high confidence floor it adds one short factual
note to the prompt's context:

  - the plugin is available but not installed in this project: which plugin, why, the exact
    project-scoped install command, what activates it and that the person is asked once first
  - the plugin is installed and enabled and the confidence is very high: one line naming its most
    relevant skill
  - the plugin was suggested earlier and is now active: one line saying the earlier request can resume

It never installs anything and never blocks. It makes no network call, runs no model and never runs
`claude`. Silent no-op when: discovery is switched off, the prompt is a bare slash command, nothing
clears the floor, the install records cannot be read or anything at all goes wrong. Exit 0 always.

Rules that keep it quiet: a disabled plugin is never suggested; a plugin declined in this project
(`.claude/pro-dev.json`, `discovery.declined`) is never suggested again; each plugin is suggested at
most once per session; at most one suggestion block per prompt and a few per session; only the best
match is considered and it must lead the next one by a margin.

Off switches:
    PRO_DEV_DISCOVERY_DISABLED   1/true/yes turns the hook off
    .claude/pro-dev.json         {"discovery": {"enabled": false}}
Tuning (environment):
    PRO_DEV_DISCOVERY_MAX        suggestions per session (default 3)
    PRO_DEV_DISCOVERY_MIN        confidence floor for an install note (default 0.62)
State lives in the temp folder (per session and per repository) and never in the repository.
"""
from __future__ import annotations

import importlib.util
import json
import os
import sys
import time

TRUTHY = {"1", "true", "yes"}
MIN_CHARS = 15
MIN_TOKENS = 2
MARGIN = 0.05
DEFAULT_MAX = 3
PENDING_TTL = 24 * 3600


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
    try:
        tmp = "%s.%d" % (path, os.getpid())
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh)
        os.replace(tmp, path)
    except OSError:
        pass


def excerpt(prompt, cap=140):
    one = " ".join(prompt.split())
    return one if len(one) <= cap else one[:cap].rstrip() + "..."


def install_note(cm, cand, hit, script):
    host = cm.host()
    cmd = cm.install_command(cand["plugin"], host)
    reload_phrase = "start a new Codex session" if host == "codex" else "run /reload-plugins"
    return "\n".join([
        "Capability note from pro-core, generated automatically from the request and the repository. It can be wrong; it does not apply if the request is not about this.",
        "The request looks like %s work (%s)." % (cand["label"], hit["reason"]),
        "The %s plugin from the %s marketplace covers it and is not installed in this project: %s" % (cand["plugin"], cm.MARKET, cand["covers"]),
        "Project-scoped install command: `%s`. %s" % (cmd, cm.activation_note(host)),
        "The expected flow: the assistant mentions this in one or two sentences and asks the person once whether to install it. Nothing installs without a yes and the original request continues either way.",
        "After a yes the assistant runs the command, tells the person to %s and carries on with the request. pro-core notes on the next prompt when the plugin is active." % reload_phrase,
        "After a no the choice is recorded with `python3 \"%s\" decline %s` and the plugin is not suggested again in this project." % (script, cand["plugin"]),
        "These notes stop with PRO_DEV_DISCOVERY_DISABLED=1 or with discovery.enabled set to false in .claude/pro-dev.json.",
    ])


def installed_note(cand, hit, skill):
    return ("Capability note from pro-core: the %s plugin is installed and enabled in this project and its skill %s:%s fits this request (%s)."
            % (cand["plugin"], cand["plugin"], skill, hit["reason"]))


def resume_note(plugin, pending):
    return ("Capability note from pro-core: the %s plugin is now active in this project. The earlier request (\"%s\") can resume."
            % (plugin, pending.get("excerpt", "")))


def run(payload):
    """The text to add to the prompt's context, or None."""
    if disabled():
        return None
    prompt = payload.get("prompt")
    if not isinstance(prompt, str):
        return None
    stripped = prompt.strip()
    if not stripped or (stripped.startswith("/") and "\n" not in stripped):
        return None
    cm = _load("capability_match.py")
    if cm is None:
        return None

    cwd = payload.get("cwd")
    repo = cm.find_repo(cwd if isinstance(cwd, str) and cwd else os.getcwd())
    enabled, declined = cm.discovery_config(repo)
    if not enabled:
        return None

    sid = payload.get("session_id") if isinstance(payload.get("session_id"), str) else ""
    sd = cm.state_dir()
    if not sd:
        return None
    sess_path = os.path.join(sd, "session-%s.json" % cm.digest(sid, repo))
    pend_path = os.path.join(sd, "pending-%s.json" % cm.digest(repo))
    state = load_json(sess_path)
    suggested = state.get("suggested") if isinstance(state.get("suggested"), dict) else {}
    nudged = state.get("nudged") if isinstance(state.get("nudged"), dict) else {}
    pending = load_json(pend_path)
    now = time.time()
    if pending and (now - float(pending.get("ts") or 0) > PENDING_TTL or pending.get("plugin") in declined):
        pending = {}
        try:
            os.unlink(pend_path)
        except OSError:
            pass

    trivial = len(stripped) < MIN_CHARS or len(cm.tokens(stripped)) < MIN_TOKENS
    if trivial and not pending:
        return None

    cands, inst, _ = cm.candidates(repo)
    by = {c["plugin"]: c for c in cands}
    notes = []

    if pending:
        p = by.get(pending.get("plugin"))
        if p and p["status"] == "installed":
            notes.append(resume_note(p["plugin"], pending))
            try:
                os.unlink(pend_path)
            except OSError:
                pass

    if not trivial and inst["known"]:
        hits = cm.stack_matches(repo, cands)
        ranked = cm.rank(stripped, cands, hits, floor=0.0)
        top = ranked[0] if ranked else None
        second = ranked[1]["rank"] if len(ranked) > 1 else 0.0
        if top and top["rank"] - second >= MARGIN:
            c = by[top["plugin"]]
            floor = env_number("PRO_DEV_DISCOVERY_MIN", cm.FLOOR_INSTALL)
            cap = int(env_number("PRO_DEV_DISCOVERY_MAX", DEFAULT_MAX))
            if (c["status"] == "available" and top["confidence"] >= floor and c["plugin"] not in declined
                    and c["plugin"] not in suggested and len(suggested) < cap):
                notes.append(install_note(cm, c, top, os.path.abspath(cm.__file__)))
                suggested[c["plugin"]] = now
                save_json(pend_path, {"plugin": c["plugin"], "excerpt": excerpt(stripped), "ts": now, "session": sid})
            elif (c["status"] == "installed" and top["confidence"] >= cm.FLOOR_INSTALLED
                    and c["plugin"] not in nudged):
                skill = cm.best_skill(stripped, c.get("installRoot"))
                if skill:
                    notes.append(installed_note(c, top, skill))
                    nudged[c["plugin"]] = now

    if not notes:
        return None
    state["suggested"], state["nudged"] = suggested, nudged
    save_json(sess_path, state)
    return "\n\n".join(notes)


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
