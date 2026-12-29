---
name: capability-discovery
description: Use when the person asks "is there a plugin for this", "what expertise do I have installed", "what am I missing", "which specialist plugin covers databases or Azure or architecture" or wants to know whether a specialist plugin of this marketplace fits the work in front of them. Matches a request against the pro-dev-skillset specialist plugins, lists which are installed, disabled or available and explains how to install and activate one in Claude Code and Codex. Not for searching the open skills ecosystem for a new skill (that is find-skills).
---

# Capability discovery

## Overview

The marketplace holds specialist plugins that a project installs when the work calls for them: architecture, a database, Azure, .NET, Python, TypeScript, platform engineering, AI, machine learning, mobile and marketing, plus stack plugins such as Next.js or Electron.
Nobody knows a plugin exists until they need it.
A `UserPromptSubmit` hook in pro-core (`capability-nudge.py`) notices this by itself in Claude Code and in Codex when its hooks are trusted.
This skill is the same check on request, for hosts that do not run the hook and for a person who asks.

It is not `find-skills`.
`find-skills` searches the open skills ecosystem and installs skills from outside this marketplace.
This skill only looks at the plugins of this marketplace and never searches the web.

## Steps

1. Pick the script.
   It is `scripts/capability_match.py` in the pro-core plugin, next to this `skills` folder.

   ```bash
   CM="${CLAUDE_PLUGIN_ROOT}/scripts/capability_match.py"
   ```

   Codex does not set `CLAUDE_PLUGIN_ROOT`.
   There, find the script relative to the installed plugin: it is `scripts/capability_match.py` inside the installed pro-core folder, for example

   ```bash
   CM="$(find "${CODEX_HOME:-$HOME/.codex}" -path '*pro-core*' -name capability_match.py 2>/dev/null | head -n 1)"
   ```

   If that finds nothing, say so and ask the person to run the check from a Claude Code session; do not guess a path.

2. To answer "is there a plugin for this", run `suggest` with the request in the person's own words.

   ```bash
   python3 "$CM" suggest --prompt "Why is this query so slow?"
   ```

   Each line names a plugin, a confidence from 0 to 1, whether it is installed, disabled or available and a one-line reason.
   Add `--json` for the structured form and `--min-confidence 0.6` to see only strong matches.
   Below about 0.6 the match is a hint and not a recommendation.

3. To answer "what do I have" or "what am I missing", run `list`.

   ```bash
   python3 "$CM" list
   ```

   It prints the installed, disabled and available specialists for this project with the install command for each available one.

4. Say what you found in plain words.
   Name the plugin and give the reason line and the confidence.
   Then say what it adds.
   Say nothing about a plugin that scored below 0.35 or that the person dismissed this session or declined for this project.

## Installing and activating

Ask the person once before anything installs.
Never install silently.
The person can say no, and there are two kinds of no.

A casual "no" or "not now" is a personal dismissal.
Record it for this session only.
It goes to the private state folder and writes nothing shared:

```bash
python3 "$CM" dismiss pro-database --session "<this session's key>"
```

A decline is different: the person says explicitly not to suggest the plugin for this project at all.
Only then record it.
It writes the shared `.claude/pro-dev.json`, so the whole team stops seeing the suggestion:

```bash
python3 "$CM" decline pro-database
```

When the answer is ambiguous, dismiss.
Never decline on a bare "no".

After a yes, install through `pro-dev.py`, which sits beside `capability_match.py`.
It acts on the one plugin only, at project scope for this project.
It never runs engine setup, never enables a disabled install and never touches another project.

```bash
PD="$(dirname "$CM")/pro-dev.py"
python3 "$PD" plan install pro-database                  # show this in a few lines, then ask
python3 "$PD" plugins install pro-database --task "<one plain line of what the person asked>"
```

The `--task` line is the request the person already confirmed, in your words and on one line.
Never pass a transcript.
In Codex add `--host codex` before the subcommand, for example `python3 "$PD" --host codex plugins install pro-database`; the script cannot tell which host it runs in from the environment alone.
The command `suggest` and `list` print is the same step without the checks and the pending note; use it only when `pro-dev.py` cannot be found.

The script ends with one instruction and records the change as pending.

- Claude Code: type `/reload-plugins`.
  Claude Code's documentation says that loads the new plugin into the running session ([reference](https://code.claude.com/docs/en/plugins/cli-reference#reload-plugins)).
  The assistant cannot run that command, must not claim it happened and must not assume the plugin's hooks are active.
  A plugin that declares a background monitor is the one case that needs a new session; the script says so when it applies.
- Codex: the plugin loads in a new Codex session.
  The script prints a `Continue: <task>` line to paste there.
  Hooks that a plugin ships run only after the person trusts them in `/hooks`; never change trust for them.

Report one of four states: active now (host evidence), pending reload, restart needed or activation unverified.
Say the session state is unknown unless you can see the plugin's skills in this session's own list.

Keep the confirmed request pending and carry on with whatever the plugin is not needed for.
On the person's next message, even a bare "ok", check availability and continue the request without asking again:

```bash
python3 "$PD" verify pro-database      # read-only: the install on disk, session shown as unknown
python3 "$PD" pending --clear pro-database   # only after the skills show in this session's list
```

If the skills are still not listed, repeat the single instruction once and do the task with what is available.
If the person said no, continue without the plugin.
After the install, a note from pro-core says the plugin is installed and becomes active after the reload or in a new session.
The first prompt of a later session that starts with the plugin installed says it is active and the earlier request can resume.

The same script answers "update this specialist" (`plugins update <plugin>`) and "update the plugins in this project" (`plugins update project`) with the same plan, one yes and one instruction.
`python3 "$PD" state <plugin>` reports the catalog's age and latest known version, the installed version and scope and what this session can use as three separate lines.
When it calls the catalog STALE, say so before saying a plugin is missing or current.

## Turning discovery off

- Set `PRO_DEV_DISCOVERY_DISABLED=1` in the environment.
- Set `discovery.enabled` to `false` in `.claude/pro-dev.json`.

`docs/capability-discovery.md` in this repository explains the scoring, the limits and the differences between hosts.
