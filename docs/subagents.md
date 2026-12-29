# Subagents: when to delegate and which model runs them

The short policy is in `CLAUDE.md` under "Model selection and delegation", which is its source of truth.
This page is the detail.
It covers the models and subagents used to develop this repo, not the `model:` that shipped agents declare for the people who install them.

## When to delegate

Make a small coherent change yourself.
A handful of one-line edits across several plugins, a version bump or a doc fix costs more to brief, run and read back through subagents than to do directly.

Delegate when the work splits into substantial independent pieces: drafting a new skill per plugin, porting an upstream change that needs reading and judgement in each plugin, auditing drift across the marketplace, or answering several research questions that each need many files read.
Send every independent Agent call in one assistant turn so they run at the same time:

```
# Substantial and independent: one turn, concurrent subagents
Agent(pro-data: draft the schema-format hook)  Agent(pro-quality: draft the lint hook)

# Serialized for no reason: same work, several times the wall clock
Agent(pro-data hook) -> wait -> Agent(pro-quality hook)

# Trivial: no subagents, edit the three manifests directly
```

Serialize only when a later piece needs an earlier one's output.
The same batching applies to independent reads, searches and validation runs.

Add an independent review, such as `/pro-quality:review` or a fresh-context reviewer, when the change is hard to undo, security-sensitive or broad enough that a second reading is likely to catch something.
Skip it for mechanical edits that the checks in `CLAUDE.md` already cover.

## Briefing a subagent

A subagent cannot see your conversation, so give it self-contained context and nothing it does not need.
State the file path, the exact change, the schema or format to follow and what done looks like.
Don't write "based on the discussion, add the hook".
Write "add a `PostToolUse` entry to `plugins/pro-data/hooks/hooks.json` with a matcher on `Write|Edit`, running `python3 \"${CLAUDE_PLUGIN_ROOT}/scripts/format-schema.py\"`".
Don't paste whole files or the conversation into the prompt when a path will do.

## Model

Choose by task and pass `model` as an alias (`opus`, `sonnet`, `haiku`) plus `effort` on every Agent call, so the choice follows the current model of each tier without a pinned version.

| Model | Use it for |
|---|---|
| Opus | Orchestration, architecture, complex implementation, difficult diagnosis, security-sensitive engineering, synthesis and independent critical review |
| Sonnet | Routine implementation, straightforward coding, plugin development, documentation, fixtures and validation |
| Haiku | Bounded research, discovery and extraction |

Escalate a piece to Opus when it needs substantial judgement, has significant consequences or carries unresolved ambiguity.
Fable is never used without the maintainer's explicit approval.
