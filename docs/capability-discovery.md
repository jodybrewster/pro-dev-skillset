# Capability discovery

Capability discovery tells a person when a specialist plugin of this marketplace fits what they just asked for and is not installed in the project.
It is advice.
It never installs anything, never blocks a prompt and stays silent when it is not sure.
The decision is [ADR-0034](./decisions/0034-capability-discovery.md).

## What a person sees

A person in a project with no `pro-database` asks why a query is slow.
Claude Code runs the `UserPromptSubmit` hook `capability-nudge.py` from pro-core before the prompt reaches the model.
The hook adds a short factual note to the prompt's context: which plugin, why, the exact install command (project scope in Claude Code) and what activates it.
The assistant mentions this in a sentence or two and asks once whether to install it.
After a yes the assistant runs `claude plugin install pro-database@pro-dev-skillset --scope project` and asks the person to run `/reload-plugins`.
The assistant carries on with the original request in the meantime.
An install record does not mean the plugin is active in the running session.
On the first prompt after the install the hook says once that the plugin is installed and becomes active after `/reload-plugins` in Claude Code or in a new session in Codex.
The earlier request can resume then.
The first prompt of a later session that starts with the plugin installed gets one line saying the plugin is active and the earlier request can resume.
Only the session that made the suggestion gets the first line.
After a no, `python3 capability_match.py decline pro-database` records it in `.claude/pro-dev.json` and the plugin is not suggested again in that project.

When a plugin was installed and enabled when the session started and the match is very strong, the note is one line naming its most relevant skill, once per session.
A plugin installed after the session started gets no such line in it.

## Where the metadata lives

There is no second registry.
Each plugin owns a `discovery` block.
A specialist keeps it in its `specialist.json` ([specialists.md](./specialists.md)).
A plugin that is not a specialist, such as a stack plugin, ships `discovery.json` at its root with `schemaVersion`, `domain`, `label`, `covers` and the same `discovery` block.
A reader that does not know the block ignores it, so `schemaVersion` stays 1.

- `intents`: 8 to 15 realistic requests that need the plugin.
- `negatives`: 5 to 10 realistic requests that share its vocabulary but do not need it.
- `strong`: phrases that alone indicate the domain, such as "slow query" or "execution plan".
- `weak`: ambiguous terms that count only beside other evidence, such as "index", "rollback", "migration" or "partition".
- `stack`: repository file globs that show the project uses the technology.

Write intents the way a person types them, with different framings of the same need.
Write negatives from the near misses you can think of: "Add a rollback button to the deployment page" belongs in the negatives of a database plugin.
`tests/check.mjs discovery` fails when a block is outside those counts.

## How a request is scored

`plugins/pro-core/scripts/capability_match.py` uses the standard library only.
It makes no network call and runs no model.
Five signals are combined as a noisy-or, so no single weak signal reaches the floor:

1. Similarity.
   TF-IDF cosine of the request to each intent, with unigrams and unordered bigrams, set against the nearest negative of the plugin and a built-in set of generic coding requests.
   A request closer to a negative than to any intent adds nothing and weakens the phrase and term evidence.
2. Strong phrases found close together in the request.
   One distinct phrase is worth 0.65, each further one 0.15.
3. Weak terms, which count only when similarity, a strong phrase, a stack hit or a named file already supports the plugin.
4. Stack globs that match a file the repository tracks, read once with `git ls-files` and cached per repository, HEAD and index time in the temp folder.
   A project that tracks `.sql` files raises the plugin a little for a request that is already about databases and does nothing for one that is not.
5. Files the request names that match a stack or trigger glob.

The result is a confidence from 0 to 1 and a one-line reason such as `mentions "slow query"; reads like "Why is this SQL query so slow?"`.
An exact phrase breaks near ties between plugins.

## What the hook does

It acts only on the best match, only when that match leads the next one by 0.05 and only above a floor.
The floor is 0.62 for an install note and 0.80 for the line about an installed plugin.

- A bare slash command and a prompt of fewer than two meaningful words are skipped.
- A disabled plugin is never suggested.
  That includes a plugin switched off in `enabledPlugins` that has no install record.
  A settings file that is a symlink is followed when its target is a regular file the current user owns.
  When a settings file exists and cannot be read every plugin counts as possibly disabled and nothing is suggested.
- A `.claude/pro-dev.json` that exists and cannot be parsed turns the hook off, because it may hold declines.
- A plugin in `discovery.declined` of `.claude/pro-dev.json` is never suggested.
- Each plugin is suggested at most once per session and at most three plugins per session.
- At most one suggestion block is added to a prompt.
- The install records must be readable.
  When they are not, nobody is told a plugin is missing.
- The hook reads `installed_plugins.json` and the marketplace clone and never runs `claude`, so a normal prompt costs a few tens of milliseconds.
  It exits 0 whatever happens.

State is a small file per session and one pending note per repository and plugin, in a private folder in the temp folder.
The folder must be a real folder owned by the current user with mode 700; when it is not, the hook stays silent.
Files are written through a private temp file and renamed.
A pending note holds an entry for each session that suggested the plugin, so one session never overwrites another's.
The excerpt is cut to 140 characters.
The stack cache keeps what one prompt computed and marks it partial, so the next prompt finishes the remaining globs.
Nothing is written into the repository except a decline.

## What it trusts

The hook never reads the repository being worked on as the catalog, because a hostile checkout could put text into the note.
The catalog is the install location the host recorded for the marketplace, then the checkout `capability_match.py` ships in, then the Codex marketplace folder.
`PRO_DEV_DISCOVERY_CATALOG` replaces all of these for development and tests.
A plugin name must be a plain name.
The label is cut to 80 characters, the covers line to 200 and each phrase to 60.
Backticks, newlines and control characters are removed before any of it reaches the note.

## Turning it off

- Set `PRO_DEV_DISCOVERY_DISABLED=1` in the environment.
- Set `{"discovery": {"enabled": false}}` in `.claude/pro-dev.json`.
- Disable pro-core's hook with the host's own hook controls.

`PRO_DEV_DISCOVERY_MAX` sets the number of suggestions per session (default 3) and `PRO_DEV_DISCOVERY_MIN` the install floor.
`.claude/pro-dev.json` is meant to be committed, so a decline is shared with the team.

## Hosts

| | Claude Code | Codex |
|---|---|---|
| Hook | `UserPromptSubmit` in pro-core's `hooks/hooks.json` | the same file, run after the person trusts the hook in `/hooks` |
| Context cap | 10,000 characters | about 2,500 tokens; the note is about 1,500 characters |
| Install command | `claude plugin install <name>@pro-dev-skillset --scope project` | `codex plugin add <name>@pro-dev-skillset` after the marketplace is added |
| Active after | `/reload-plugins` or a new session; the assistant cannot run that command | a new session |
| Install records | `installed_plugins.json` and `enabledPlugins` | `~/.codex/config.toml`, best effort |

The Codex install records are read on a best-effort basis.
When they cannot be read the hook stays silent instead of guessing.
The `capability-discovery` skill still answers on request.
The `capability-discovery` skill is the path for a host that does not run the hook: it runs `capability_match.py suggest` and `list` and explains the steps.

## Limits

- The match is lexical.
  A request that paraphrases an intent with none of its words is missed.
  The floor trades recall for precision on purpose, because a note that fires on ordinary work teaches people to ignore it.
- Similarity looks at the prompt and nothing else.
  It does not read the conversation or the files open in the editor, except that a named file counts.
- A prompt of a few words that happens to contain a strong phrase can fire.
  The nearest-negative check weakens it but cannot remove it.
- A plugin that is installed in another project and not this one counts as available here.
- The discovery blocks are written by hand and drift from the plugin if nobody updates them with it.

## Measuring it

`node tests/discovery-eval.mjs` runs the real hook over [`tests/cases/discovery.jsonl`](../tests/cases/discovery.jsonl) and [`tests/cases/discovery-conversations.jsonl`](../tests/cases/discovery-conversations.jsonl) against a fake marketplace built from the files on disk.
It prints precision, recall and the false-positive rate on prompts that expect nothing, plus the per-turn result of every conversation.
`--min-precision`, `--min-recall` and `--max-fpr` turn it into a gate; each takes a number as `--flag N` or `--flag=N` and exits 2 without one.
A conversation turn that differs from its expectation fails the run with or without a gate.
The caller's `PRO_DEV_DISCOVERY_*` variables are not passed on.
It takes a few seconds and needs no key.
The case files are the development set the blocks were tuned against, so their numbers are optimistic.

`node tests/discovery-eval.mjs --holdout` scores [`tests/cases/discovery-holdout.jsonl`](../tests/cases/discovery-holdout.jsonl) instead.
Those 117 prompts were written by an agent that never saw the discovery blocks or the development set.
The hold-out is reported, never gated and never used for tuning, so it stays an honest estimate.
On 2026-12-29 it scored precision 96.8 percent (61/63), recall 81.3 percent (61/75) and a false-positive rate of 2.4 percent (1/42).
Most misses are short questions that name the technology but none of its strong phrases, such as a TypeScript compiler error pasted on its own.
When a hold-out miss is fixed, move that prompt into the development set and write a fresh replacement for the hold-out.

## Related

- [specialists.md](./specialists.md): `specialist.json` and how `pro-ai-sdlc-egm` selects specialists.
- [hook-loading.md](./hook-loading.md): the hook-loading law.
- The `capability-discovery` skill in pro-core.
