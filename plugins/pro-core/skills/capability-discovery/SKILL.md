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
   Say nothing about a plugin that scored below 0.35 or that the person declined.

## Installing and activating

Ask the person once before anything installs.
Never install silently.
The person can decline.
A decline is recorded for this project:

```bash
python3 "$CM" decline pro-database
```

After a yes, run the install command that `suggest` or `list` printed.

- Claude Code: `claude plugin install <name>@pro-dev-skillset --scope project`.
  The plugin is not active until the person runs `/reload-plugins` or starts a new session.
  The assistant cannot run that slash command, so ask the person to run it.
- Codex: the install command `codex plugin add <name>@pro-dev-skillset`.
  A plugin added this way is active only in a new Codex session.
  Hooks that a plugin ships run only after the person trusts them in `/hooks`.

Carry on with the original request while the plugin is not active yet.
If the person said no, continue without the plugin.
After the install, a note from pro-core says the plugin is installed and becomes active after the reload or in a new session.
The first prompt of a later session that starts with the plugin installed says it is active and the earlier request can resume.

## Turning discovery off

- Set `PRO_DEV_DISCOVERY_DISABLED=1` in the environment.
- Set `discovery.enabled` to `false` in `.claude/pro-dev.json`.

`docs/capability-discovery.md` in this repository explains the scoring, the limits and the differences between hosts.
