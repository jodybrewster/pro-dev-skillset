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
It suggests a plugin that is available and not installed with the exact project-scoped install command and the activation step for the host.
It names the skill of an installed plugin only at very high confidence.
It never suggests a disabled plugin or a plugin declined in `.claude/pro-dev.json`.
It suggests each plugin once per session and at most one per prompt.
It never installs and never blocks.
The assistant asks the person once before anything installs.
A `capability-discovery` skill does the same check on request for hosts without the hook.

`pro-ai-sdlc-egm` ships a byte-identical copy of `capability_match.py` and `specialists.py` uses the block when present as one more way a specialist becomes relevant.
The path and keyword rule is unchanged.
It decides alone when the block or the copy is missing, so the loop still works with pro-core absent.

## Consequences

Adding a plugin to discovery means writing its block and nothing else.
The block is a claim a reviewer checks: intents and negatives must read like real requests and the negatives must include the near misses.
The matcher is a lexical guess and it will miss paraphrases it has no intent for; the floor is set so a miss is silent and a false hit is rare.
`tests/discovery-eval.mjs` scores single prompts and multi-turn conversations offline and reports precision, recall and the false-positive rate.
A plugin installed from a shell is not active until the person reloads plugins in Claude Code or starts a new session in Codex, so the hook leaves a note per repository and says the earlier request can resume when it sees the plugin active.
Reverse it if the notes are mostly ignored or wrong in use, or if a host offers a way to install and activate in one step.

## Enforced by

- [`tests/check.mjs`](../../tests/check.mjs) `discovery`: the two copies of `capability_match.py` are identical and every discovery block has 8 to 15 intents and 5 to 10 negatives.
- [`tests/unit/capability-nudge.test.mjs`](../../tests/unit/capability-nudge.test.mjs): rate limiting, declines, disabled plugins, the off switches, hosts and the five required prompts.
- [`tests/discovery-eval.mjs`](../../tests/discovery-eval.mjs): precision, recall and false-positive gates over [`tests/cases/discovery.jsonl`](../../tests/cases/discovery.jsonl) and [`tests/cases/discovery-conversations.jsonl`](../../tests/cases/discovery-conversations.jsonl).
- [`tests/unit/specialists.test.mjs`](../../tests/unit/specialists.test.mjs): the loop uses the block and falls back without it.
