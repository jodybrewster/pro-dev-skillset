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
After a no or a "not now", the assistant runs `python3 capability_match.py dismiss pro-database --session KEY`.
That keeps the plugin quiet for the rest of that session, is stored only in the private state folder and writes nothing into the project.
A later session may ask again.
Only when the person says not to suggest the plugin for this project does the assistant run `python3 capability_match.py decline pro-database`.
That records it in `.claude/pro-dev.json`, which is shared with the team.
The plugin is then not suggested again in that project.
A casual dismissal never writes a shared file.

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
- `terms`: optional.
  The vocabulary tier: names a person types when the work is in this domain and that ordinary requests do not use, such as an API (`generateStaticParams`, `useSuspenseQuery`), a tool (`pg_repack`, `dotnet-counters`), a setting (`verbatimModuleSyntax`), a diagnostic or a metric (`brier score`).
  One term counts a little, two together count like a strong phrase and more count more.
  Keep out words an ordinary request uses ("epoch", "champion", "slot").
  Derive them from the plugin's own content, not from memory: `node tests/discovery-vocab.mjs <plugin>` proposes candidates (see "Deriving the vocabulary").
- `patterns`: optional.
  Regular expressions for formats a phrase list cannot express, such as a compiler error code (`TS2322`, `CS8618`, `AADSTS50058`), a pod status (`CrashLoopBackOff`) or the lines of a query plan (`Seq Scan on`, `cost=0.00..35.50`).
  Each entry is a string or `{"re": ..., "why": ...}`; `why` is the short description that appears in the note.
  A pattern counts like a strong phrase.
  The guard is an allowlist and a pattern that breaks it is rejected, not cut.
  A pattern may use literals, character classes, `\b`, anchors, `.`, alternation and non-capturing groups.
  It is at most 100 characters.
  A quantifier may sit only on a single literal, class or `.`, never on a group.
  It may hold at most one open-ended `*` or `+`, at most six quantifiers in all, and every `{m,n}` bound is at most 60.
  Inline flags (`(?x)`, `(?i)`), named groups, comments, lookarounds, back references and conditionals are rejected.
  An entry that breaks a rule or does not compile is ignored.
  A pattern is compiled once, case-insensitively, and runs against the first 500 characters of the request.
  `tests/unit/capability-nudge.test.mjs` times every shipped pattern against 2,000-character adversarial input and fails over 20 ms.

Write intents the way a person types them, with different framings of the same need.
Write negatives from the near misses you can think of: "Add a rollback button to the deployment page" belongs in the negatives of a database plugin.
`tests/check.mjs discovery` fails when a block is outside those counts.

## How a request is scored

`plugins/pro-core/scripts/capability_match.py` uses the standard library only.
It makes no network call and runs no model.
Seven signals are combined as a noisy-or, so no single weak signal reaches the floor:

1. Similarity.
   TF-IDF cosine of the request to each intent, with unigrams and unordered bigrams, set against the nearest negative of the plugin and a built-in set of generic coding requests.
   A request closer to a negative than to any intent adds nothing and weakens the phrase and term evidence.
2. Strong phrases found close together in the request.
   One distinct phrase is worth 0.65, each further one 0.15.
3. Weak terms, which count only when similarity, a strong phrase, a stack hit or a named file already supports the plugin.
4. Stack globs that match a file the repository tracks, read once with `git ls-files` and cached per repository, HEAD and index time in the temp folder.
   A project that tracks `.sql` files raises the plugin a little for a request that is already about databases and does nothing for one that is not.
5. Files the request names that match a stack or trigger glob.
6. Vocabulary terms: 0.35 for one distinct term, 0.62 for two, 0.75 for three and 0.85 for four or more.
   A term whose words a strong phrase already used adds nothing.
7. Session context: a weak term in a follow-up counts when a recent turn of the same session was about the same domain (see "Session context").

A diagnostic pattern is evidence of the same weight as a strong phrase.

### Chores that only mention a technology

A request that edits wording or presentation and happens to name a technology does not need its plugin: "fix the typo in the Postgres section of the README", "change the page title to mention Kubernetes", "add a comment above the Terraform module".
The classifier is an edit verb (fix, change, edit, update, rename, reword, add, remove, make and similar) plus a small-scope object.
Some objects are small anywhere: typo, spelling, grammar, wording, capitalisation, tagline, blurb, tooltip, placeholder, docstring, README, changelog, sentence, paragraph, banner, footer, caption.
Others count only when the request holds no structural word: text, label, title, comment, copy, heading, description and name are small in a page and structural in a schema, so "change the column type to text" is database work and "add an index on the comments table" is too.
A chore keeps its match only with strong evidence beyond the bare technology name.
That is a diagnostic pattern, two multi-word domain phrases or one multi-word phrase or term beside a sign of trouble (slow, fail, crash, deadlock, timeout and similar).
Otherwise its confidence is cut to 0.3 of its value.
"Fix the typo in this SQL that makes the query slow" still reaches the database plugin.
The rule applies to prompts and not to the design documents the loop scores, which routinely contain such words.

A lone strong phrase in a request about writing (a README badge, a blog post, hero text) is discounted, because a technology named in copy is the subject of the text and not a design question.
Acknowledgements and go-aheads ("ok sounds good, go ahead") are a shared negative class, so they match no plugin.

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
- Each plugin is suggested at most once per session, so every topic gets its own note and a topic that comes back does not repeat.
  There is no fixed cap per session: a fourth and a fifth distinct topic are suggested like the first.
- A noise budget allows at most 3 notes in any run of 6 prompts.
  A suggestion held back by the budget is not marked as made, so the same request is suggested once the window has passed.
- A plugin dismissed with "not now" is not suggested again in that session.
- At most one suggestion block is added to a prompt.
- The install records must be readable.
  When they are not, nobody is told a plugin is missing.
- The hook reads `installed_plugins.json` and the marketplace clone and never runs `claude`, so a normal prompt costs a few tens of milliseconds.
  It exits 0 whatever happens.

State is a small file per session and one pending note per repository and plugin, in a private folder in the temp folder.
The folder must be a real folder owned by the current user with mode 700; when it is not, the hook stays silent.
Files are written through a private temp file and renamed.
A pending note holds an entry for each session that suggested the plugin, so one session never overwrites another's.
Each entry keeps its session key, so `dismiss` removes only its own session's entry.
A dismissal made before the session was first seen holds as well.
The excerpt is cut to 140 characters.
The stack cache keeps what one prompt computed and marks it partial, so the next prompt finishes the remaining globs.
Nothing is written into the repository except a decline.

## Deriving the vocabulary

`node tests/discovery-vocab.mjs [plugin] [--top N] [--json]` proposes candidate terms from each plugin's own files: the `SKILL.md` frontmatter, headings and backticked names, the sidecar files next to each skill, `CAPABILITIES.md` and the agent and command descriptions.
It extracts identifier-shaped names (camelCase, PascalCase, snake_case, dotted APIs, kebab tool names, error codes and acronyms).
It scores them by how often the plugin uses them and how few other plugins do.
It leaves out whatever the block already lists.
A person then curates the proposal.
A candidate stays when someone would type it asking for this domain's help.
A word that ordinary coding requests use is dropped, even when the plugin uses it a lot.
The curated lists were checked against the plugins' own Markdown: 527 of 724 terms occur in the plugin's skills, sidecars, `CAPABILITIES.md` or agents.
The rest are public names of the same tools and APIs that the plugin's content covers without spelling them out.

## Session context

A follow-up such as "Should we partition it by customer or month?" names no database word beside "partition", which is ambiguous on its own, so in a fresh session it stays quiet.
After a prompt about a Postgres reporting query it resolves to the database plugin.
The hook keeps one short-lived signal per project and session in the private state folder: the plugin id of the last clear domain and the turn it happened in, nothing else.
It never stores prompt text and never reads a transcript.

- A prompt sets the subject when its best match on its own words is at least 0.5 and leads the next by the usual margin.
  Only such a direct match refreshes the subject.
  A follow-up that fires because of the subject does not restart its window.
- The subject counts for three further prompts and then expires.
  Acknowledgements and vague follow-ups neither refresh it nor clear it.
- The subject helps only when no plugin clears the floor on its own, so it never takes the lead from a real match in another domain.
- It is cleared when a prompt clearly changes the subject.
  A strong match for another domain replaces it.
  An ordinary coding chore with none of the domain's words (a button, a typo, a rename) removes it.
- It only lets the domain's weak terms count and adds evidence to a follow-up that holds one of them.
  A follow-up with no weak term, one that is nearer to a negative, a disabled plugin, a declined plugin or a plugin already suggested in the session is unaffected.
- A plugin is never recommended twice in a session.

## Whose install record counts

An install record belongs to a project by its scope and `projectPath`, in the `installed_plugins.json` format `{"version": 2, "plugins": {"name@marketplace": [{"scope", "projectPath", "installPath", "version"}]}}`.

- A `user` record counts in every project.
- A `project` or `local` record counts only when `realpath(projectPath)` equals one of the roots.
  The roots are the project root (the nearest folder holding `.git`, which is what `git rev-parse --show-toplevel` returns), the main checkout when this is a linked worktree and the directory the session was launched in.
  Claude Code may record `projectPath` and read project settings for a launch directory such as a monorepo subfolder, so an install recorded for `/mono/packages/app` counts in a session launched there.
  A sibling subfolder's install does not count, and neither does one for the parent folder of the launch directory.
- A nested independent repository neither inherits its parent's record nor lends its own to the parent or to a sibling.
- A linked worktree counts the main checkout's record.
  The main checkout does not count a record that exists only for one of its worktrees.
- A record with no path counts nowhere.
- An explicit `false` for the plugin in user settings or in the project or local settings of any root wins over every record and over a later `true`.
  Settings of another project or of a sibling subfolder are never read.

## What it trusts

The hook never reads the repository being worked on as the catalog, because a hostile checkout could put text into the note.
The catalog is the install location the host recorded for the marketplace, then the checkout `capability_match.py` ships in, then the Codex marketplace folder.
`PRO_DEV_DISCOVERY_CATALOG` replaces all of these for development and tests.
`PRO_DEV_DISCOVERY_CATALOG`, `PRO_DEV_DISCOVERY_STATE`, `PRO_DEV_PLUGINS_ROOT`, `PRO_DEV_CLAUDE_HOME` and `CLAUDE_CONFIG_DIR` are ignored when they point inside the repository being worked on, because a cloned repository's project settings can set environment variables.
A plugin name must be a plain name.
The label is cut to 80 characters, the covers line to 200 and each phrase to 60.
Backticks, newlines and control characters are removed before any of it reaches the note.

## Turning it off

- Set `PRO_DEV_DISCOVERY_DISABLED=1` in the environment.
- Set `{"discovery": {"enabled": false}}` in `.claude/pro-dev.json`.
- Disable pro-core's hook with the host's own hook controls.

Tuning, each as an environment variable or under `discovery` in `.claude/pro-dev.json` (the environment wins):

| Environment | Config | Default |
|---|---|---|
| `PRO_DEV_DISCOVERY_MAX` | `maxPerSession` | no cap; a fraction floors, so 2.5 is 2 |
| `PRO_DEV_DISCOVERY_NOTES` | `budget.notes` | 3 |
| `PRO_DEV_DISCOVERY_WINDOW` | `budget.window` | 6 prompts |
| `PRO_DEV_DISCOVERY_MIN` | none | 0.62 |

`.claude/pro-dev.json` is meant to be committed, so a decline is shared with the team.
That is why only an explicit "not for this project" writes it.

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
- A plugin installed for another project and not this one counts as available here, which is correct: the person may want it here too.
- The session context follows one subject.
  A conversation that moves between two domains every turn gets no help from it.
- A follow-up with no domain word at all ("what about the second option?") is not rescued by context.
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
When a hold-out miss is fixed, move that prompt into the development set and write a fresh replacement for the hold-out.

### Frozen benchmark, before and after the hard-discovery change

`tests/cases/discovery-holdout-frozen.jsonl` is a byte-for-byte copy of the 117-prompt hold-out as it stood before the matcher was reworked (same ids and order).
`node tests/discovery-eval.mjs --frozen` scores it.
It is a fixed benchmark and is never edited.
The live hold-out may be replaced with a fresh blind set later.

| Frozen set, 117 prompts | Precision | Recall | False positives on 42 negatives |
|---|---|---|---|
| Before (PR 240, `4ea8f3d4`) | 96.8 percent (61/63) | 81.3 percent (61/75) | 2.4 percent (1/42) |
| After the first change (`2ccdfa91`) | 97.0 percent (64/66) | 85.3 percent (64/75) | 2.4 percent (1/42) |
| After the chore classifier and vocabulary tier (`96a2459d`) and the review fixes | 97.0 percent (65/67) | 86.7 percent (65/75) | 2.4 percent (1/42) |

The recall target of 90 percent is not met on the frozen set.
The matcher was changed using the development set only, with new development prompts for the cases in the brief: a falling acquisition-cost question, a plan with a sequential scan despite an index, a compiler diagnostic, a README badge and other technology mentions and competing domains.
The baseline miss list had to be recorded before any change, so it was seen.
The three prompts the change fixed belong to the categories the brief named (plan vocabulary, compiler error formats, an identity-provider error code), so the frozen set is no longer blind to those categories.
It cannot say how a fresh set behaves.
The other misses are paraphrase gaps that need their own intents and were not tuned against.

Output of `node tests/discovery-eval.mjs --holdout --verbose` before any edit:

```
single prompts: 117 (75 positive, 42 expect nothing)
  precision 96.8% (61/63)  recall 81.3% (61/75)  false-positive rate on negatives 2.4% (1/42)
  missed: "can you review our architecture before the board signs off? it's in docs/design/payments-v2.md" expected pro-architecture got null
  missed: "need a capability map for the whole org, which systems overlap, what should we retire" expected pro-architecture got null
  missed: "how should we do the event backbone? kafka vs service bus, and who owns the schemas" expected pro-architecture got pro-azure
  missed: "entra app registration keeps failing with AADSTS7000215, what's wrong" expected pro-azure got null
  missed: "this query does a seq scan on orders even though there's an index on customer_id, explain output attached" expected pro-database got null
  missed: "plan the backup and restore for our primary, RPO 5 minutes" expected pro-database got null
  missed: "should this be a junction table or a jsonb array? we query by tag a lot" expected pro-database got null
  missed: "how do I run a background worker with IHostedService and graceful shutdown" expected pro-dotnet got null
  missed: "design the internal developer platform: golden paths, self-service environments" expected pro-platform got null
  missed: "how do I type a function that takes a key of an object and returns the matching value type" expected pro-typescript got null
  missed: "Type 'string | undefined' is not assignable to type 'string' in src/lib/user.ts line 44" expected pro-typescript got null
  missed: "how do I evaluate prompt changes before shipping? we have no test set yet" expected pro-ai got null
  missed: "write a route handler in app/api/webhook/route.ts that verifies the stripe signature" expected pro-nextjs got null
  missed: "which components should be islands and which client: directive do I use" expected pro-astro got null
  false positive: "add a migration comment header to the sql file saying who wrote it" expected null got pro-database
```

Output of `node tests/discovery-eval.mjs --frozen --verbose` after the last change:

```
single prompts: 117 (75 positive, 42 expect nothing)
  precision 97.0% (65/67)  recall 86.7% (65/75)  false-positive rate on negatives 2.4% (1/42)
  missed: "can you review our architecture before the board signs off? it's in docs/design/payments-v2.md" expected pro-architecture got null
  missed: "need a capability map for the whole org, which systems overlap, what should we retire" expected pro-architecture got null
  missed: "how should we do the event backbone? kafka vs service bus, and who owns the schemas" expected pro-architecture got pro-azure
  missed: "plan the backup and restore for our primary, RPO 5 minutes" expected pro-database got null
  missed: "should this be a junction table or a jsonb array? we query by tag a lot" expected pro-database got null
  missed: "how do I run a background worker with IHostedService and graceful shutdown" expected pro-dotnet got null
  missed: "design the internal developer platform: golden paths, self-service environments" expected pro-platform got null
  missed: "how do I type a function that takes a key of an object and returns the matching value type" expected pro-typescript got null
  missed: "how do I evaluate prompt changes before shipping? we have no test set yet" expected pro-ai got null
  missed: "which components should be islands and which client: directive do I use" expected pro-astro got null
  false positive: "add a migration comment header to the sql file saying who wrote it" expected null got pro-database
```

Fixed since the baseline: the sequential scan prompt, the `Type 'string | undefined' is not assignable` prompt, the `AADSTS` prompt and the Next.js route handler prompt.

### Development set, before and after

The development set grew from 123 to 231 prompts: the brief's cases, 28 chores that mention a technology across fifteen technologies, 52 prompts written in a domain's own vocabulary (three or four per plugin) and six ordinary requests that reuse a domain's words.
It is the set the blocks are tuned on, so every number here is optimistic.
The vocabulary prompts were written before the term lists, but by the same author from the same domain knowledge.

| Dev set | Prompts | Precision | Recall | False positives on negatives |
|---|---|---|---|---|
| Original, before the first change | 123 | 98.6 percent (72/73) | 98.6 percent (72/73) | 2.0 percent (1/50) |
| Brief's cases, before the matcher changes | 145 | 93.8 percent (75/80) | 89.3 percent (75/84) | 6.6 percent (4/61) |
| Brief's cases, after the first change | 145 | 100.0 percent (83/83) | 98.8 percent (83/84) | 0.0 percent (0/61) |
| With chores and vocabulary, before the second change | 225 | 86.9 percent (119/137) | 87.5 percent (119/136) | 18.0 percent (16/89) |
| With chores and vocabulary, after | 231 | 99.3 percent (134/135) | 98.5 percent (134/136) | 0.0 percent (0/95) |

Before the second change, 16 of the 28 chores fired for the technology they named and 16 of the 52 vocabulary prompts were missed.
After it, the chore classifier removed every chore false positive and the vocabulary tier recovered 15 of the 16 missed vocabulary prompts.
The two misses left on the development set are a service-split question with no domain words and an `az containerapp` prompt that the platform plugin also claims.

On the frozen set the second change took recall from 85.3 percent (64/75) to 86.7 percent (65/75) with precision 97.0 percent (65/67) and one false positive on 42 negatives.
A separate blind set of 150 prompts scored precision 91.0 percent, recall 74.0 and false positives 9.3 percent (5/54) on the first change, which is what the chore classifier and the vocabulary tier were written to address.

### Conversation expectations changed by the new behaviour

No existing expectation in `tests/cases/discovery-conversations.jsonl` changed.
The `session-cap` case keeps its four expectations, but the reason is now the noise budget: three notes in a burst of prompts is the budget and the fourth topic waits.
The new `noise-budget-burst-then-recovery` and `fourth-and-fifth-topics-are-not-dropped` cases show that a fourth and a fifth topic are suggested once prompts have passed.
The unit test `one suggestion block per prompt; a burst of four prompts gets three notes and MAX caps explicitly` has a new title and the same assertions.
The note's text gained a line for `dismiss` and one line count and backtick count in its unit test went from 8 lines and 4 backticks to 9 lines and 6.

## Related

- [specialists.md](./specialists.md): `specialist.json` and how `pro-ai-sdlc-egm` selects specialists.
- [hook-loading.md](./hook-loading.md): the hook-loading law.
- The `capability-discovery` skill in pro-core.
