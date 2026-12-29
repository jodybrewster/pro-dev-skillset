# ADR-0034: Capability discovery reads a discovery block each plugin owns and runs as a cheap per-prompt hook

Status: proposed
Date: 2026-12-28
Decided by: the maintainer

## Context

ADR-0031 made specialist plugins opt-in and ADR-0032 lets the design loop use the ones that are installed.
Nothing tells a person that a specialist exists when they need it.
A project that asks why a query is slow gets a general answer and never learns that `pro-database` is one install away.
The loop already names missing specialists, but only inside `pro-ai-sdlc-egm` and only from path and keyword triggers, which are written for diffs and design files and not for what a person types.

A second registry of "which plugin answers which question" would drift from the plugins it describes.
A model call on every prompt costs money and time that a hint does not deserve.
A keyword list alone produces the false positives that teach people to ignore the channel: "rollback", "index" and "migration" are everywhere.

## Decision

Each plugin owns a `discovery` block.
A specialist keeps it inside its `specialist.json` and a stack plugin that is not a specialist ships a `discovery.json` at its root.
The block lists realistic requests that need the plugin (`intents`), realistic requests that share its vocabulary but do not (`negatives`), phrases that alone indicate the domain (`strong`), ambiguous terms that count only beside other evidence (`weak`) and repository file globs that show the project uses the technology (`stack`).
`schemaVersion` stays 1 and a reader that does not know the block ignores it.

`plugins/pro-core/scripts/capability_match.py` scores a request against the blocks with standard library code, no network and no model.
It combines TF-IDF similarity to the intents against the nearest negative, strong phrases, weak terms that count only with other support, stack globs found in `git ls-files` and files the request names.
A request nearer to a negative than to any intent scores low.

A `UserPromptSubmit` hook in pro-core (`capability-nudge.py`) acts only above a high confidence floor and only on the best match.
It suggests a plugin that is available and not installed with the exact install command for the host (project scope in Claude Code) and the activation step.
It names the skill of an installed plugin only at very high confidence and only when the plugin was installed and enabled when the session started, because an install record does not mean the plugin is active.
It never suggests a disabled plugin or a plugin declined in `.claude/pro-dev.json`.
It suggests each plugin once per session and at most one per prompt.
It never installs and never blocks.
The assistant asks the person once before anything installs.
A `capability-discovery` skill does the same check on request for hosts without the hook.

`pro-ai-sdlc-egm` ships a byte-identical copy of `capability_match.py` and `specialists.py` uses the block when present as one more way a specialist becomes relevant.
In the loop a discovery match counts as relevant only with two independent signals in one paragraph: two distinct strong phrases, or one strong phrase and a similarity to an intent that holds without the phrase's own words.
A negative that dominates the paragraph cancels it and one strong word alone is not enough, which is ADR-0032's two-signal rule applied to the block.
The path and keyword rule is unchanged.
It decides alone when the block or the copy is missing, so the loop still works with pro-core absent.

## Consequences

Adding a plugin to discovery means writing its block and nothing else.
The block is a claim a reviewer checks: intents and negatives must read like real requests and the negatives must include the near misses.
The matcher is a lexical guess and it will miss paraphrases it has no intent for; the floor is set so a miss is silent and a false hit is rare.
`tests/discovery-eval.mjs` scores single prompts and multi-turn conversations offline and reports precision, recall and the false-positive rate.
The hook is advice that reads files other tools write, so its inputs are untrusted: the repository being worked on is never read as the catalog (the host's record of the marketplace, then the checkout the script ships in), every string a plugin supplies is cut and stripped of backticks, newlines and control characters before it reaches the note, the state folder must be a real folder owned by the user with mode 700 or the hook stays silent.
A settings or config file that cannot be read means no plugin is suggested.
A plugin installed from a shell is not active until the person reloads plugins in Claude Code or starts a new session in Codex.
The hook records which plugins were installed when it first saw a session and keeps a pending note per repository and plugin that carries the session that made the suggestion.
The originating session is told once that the plugin is installed and becomes active after a reload or in a new session; a later session that starts with the plugin installed is told once that it is active and the earlier request can resume.
Reverse it if the notes are mostly ignored or wrong in use, or if a host offers a way to install and activate in one step.

## Enforced by

- [`tests/check.mjs`](../../tests/check.mjs) `discovery`: the two copies of `capability_match.py` are identical and every discovery block has 8 to 15 intents and 5 to 10 negatives.
- [`tests/unit/capability-nudge.test.mjs`](../../tests/unit/capability-nudge.test.mjs): rate limiting, declines, disabled plugins, the off switches, hosts and the five required prompts.
- [`tests/discovery-eval.mjs`](../../tests/discovery-eval.mjs): precision, recall and false-positive gates over [`tests/cases/discovery.jsonl`](../../tests/cases/discovery.jsonl) and [`tests/cases/discovery-conversations.jsonl`](../../tests/cases/discovery-conversations.jsonl).
- [`tests/unit/specialists.test.mjs`](../../tests/unit/specialists.test.mjs): the loop uses the block and falls back without it.
