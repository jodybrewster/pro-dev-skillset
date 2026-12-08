# pro-ai-sdlc

The AI-native SDLC as one plugin, stack-agnostic.
The playbook is the guide and this plugin is where it is encoded.
The whole loop works from Claude Code alone in any repo that has the plugin installed.
Mieruka runs the same loop too.
Its board and chat start the plugin's commands and its autorun works accepted intents by itself, reading the plugin's templates and rules.
It is a Claude Code only plugin: its commands target Claude Code and make no promise for Codex.

Reference architecture: `ai-sdlc-kit-sample-repo`, a checkout kept beside this one if present, the kit installed into a repo.
`/pro-core:pro-dev install` writes toward that shape, with one departure: `intent/<id>-<slug>/{intent,spec,plan}.md` (or `intent/<date>-<slug>/` in a repo with no shortcode) live in one folder instead of flat `specs/` and `plans/`.

## The loop

| Stage | Command | Writes |
|---|---|---|
| Intent | `/pro-ai-sdlc:intent` | `intent/<ID>-<slug>/intent.md` in a repo with a shortcode, else `intent/<date>-<slug>/intent.md` |
| Spec | `/pro-ai-sdlc:spec` | `spec.md` beside the intent |
| Plan | `/pro-ai-sdlc:plan` | `plan.md` beside the spec |
| Build | `/pro-ai-sdlc:execute` | a worktree and branch off the default branch, the built change, the plan's Done section and an open PR; never a merge |
| Decision | `/pro-ai-sdlc:adr` | an ADR for a decision with no change behind it |
| Review | `/pro-ai-sdlc:review` | findings, a local finding ledger and, on a yes, one line in the agent file when a class of finding repeats |
| Incident | `/pro-ai-sdlc:incident` | `incident.md` beside a new `intent.md`, with the raw evidence kept out of git |
| PR | `/pro-ai-sdlc:pr-babysit` | fixes on the PR branch, never a merge; on a merged PR it runs the cleanup |
| Cleanup | `scripts/cleanup-merged.py --apply`, run by `/pro-ai-sdlc:pr-babysit` on a merged PR and by the factory runner after its merge | the final step of shipping: removes the clean worktrees and the local and remote branches a merged pull request leaves behind and keeps everything else, with a reason; a dry run is the default |
| Setup | `/pro-core:pro-dev install` | the agent file block, `intent/`, `REVIEW.md`; commits nothing |

## Templates

The templates are plain files at stable paths, nothing is generated at runtime, and each command reads its own:

- `templates/intent.md`
- `templates/spec.md`
- `templates/plan.md`
- `templates/adr.md`
- `templates/incident.md`
- `templates/REVIEW.md`
- `references/definition-of-done.md`, the standing definition of done that every plan's `## Done` section cites

The interview rules for `/pro-ai-sdlc:intent` live in `commands/intent.md`.
Another tool that wants the same fields reads these files from the installed plugin.

## Change ids

A repo that declares a shortcode in a tracked `intent/project.json` (`{"shortcode": "PDS"}`) gives every change an id such as `PDS-51` ([ADR-0026](../../docs/decisions/0026-change-ids.md)).
`/pro-ai-sdlc:intent` and `/pro-ai-sdlc:incident` allocate it, name the folder `intent/<ID>-<slug>/` and write `id:` first in the frontmatter; `/pro-ai-sdlc:spec` and `/pro-ai-sdlc:plan` copy it into every file they write.
Tools read the id from frontmatter and never from the folder name.
Every script that reads a folder accepts both forms.
Without the file the loop works as before with date folders.

- `scripts/ids.py claim` prints the next id and claims it on origin by pushing an empty commit to `refs/change-ids/<id>`, which succeeds only when nobody holds that ref ([ADR-0030](../../docs/decisions/0030-claimed-change-ids.md)).
  Two people who start an intent at the same moment get different numbers; with origin out of reach the id is printed and a line says it is not claimed.
- `scripts/ids.py next` prints the same number and claims nothing.
  Both count the ids on every origin ref, every local branch and the working tree, the claims on origin and every intent folder git history ever added, so a deleted intent keeps its number.
- `scripts/ids.py check` exits 1 when two intents share an id and names the later one; the execute gate stops a build for either.
- `scripts/ids.py renumber <folder>` claims a new id for that intent, renames its folder and rewrites its `id:` lines; it commits nothing.
- `scripts/ids.py backfill` prints the ids it would give intents that have none, in `created:` order; `--write` inserts each as the first frontmatter line.

An id is never reused: a dropped or deleted intent keeps its number.

## Building a plan

`/pro-ai-sdlc:execute <path to plan.md>` runs on Opus, which builds the plan and dispatches subagents when a step benefits from one.
Two scripts hold the parts that must not depend on the model:

- `scripts/execute-gate.py` passes only a plan that is tracked, committed, `Status: approved` and not yet built, whose branch name is free locally and on origin.
- `scripts/copy-env.py` copies the main checkout's git-ignored `.env`, `.env.*`, `.dev.vars` and `.dev.vars.*` files into the worktree, outside `node_modules`.
  It prints relative paths only, never contents.
  A symlink is recreated as the same link.
  Every copy is removed if one would not be ignored in the worktree or fails.

The worktree is a sibling folder `../<repo>.<slug>` on a branch from `origin/<default branch>`; the session moves into it.
`/pro-ai-sdlc:execute` also has a stop list: it pauses for a person before a step that touches auth, migrations, payments, deploys or secrets unless the plan's Risks names the category and the header names an approver.
The run stops on a failed gate, an unignored env file or a red baseline; otherwise it goes on to the pull request.

## Records

`/pro-ai-sdlc:incident`, `/pro-ai-sdlc:review` and the visual check in `/pro-ai-sdlc:execute` write records in the shape of [docs/loop-records.md](../../docs/loop-records.md), through `scripts/evidence.py`.
Each lands under the excluded `.pro-dev/` and, when the repo has an ignored `.mieruka/evidence/`, there too.

- `scripts/incident.py` prepares the excluded evidence folder, refuses an `incident.md` that holds a credential and writes the incident record.
- `scripts/lessons.py` keeps the finding ledger and writes a review lesson when a class repeats on a second change.
- `scripts/visual.py` copies a screenshot and writes the visual check of a UI step against the plan's `Mock:`.

## Decisions

ADRs enter the loop at four points:

- `/pro-ai-sdlc:intent` flags a likely decision under Open questions and writes no ADR.
- `/pro-ai-sdlc:spec` answers `ADR needed:` in Flagged concerns and, on yes, drafts the ADR as `proposed` in the same commit as the spec.
- The Done section of `plan.md` accepts it: the person's sign-off moves the ADR to `accepted`.
- `/pro-ai-sdlc:adr` records a decision with no change behind it, standalone and `accepted`.

The folder is `docs/adr/` if it exists, else `docs/decisions/` if it exists, else a new `docs/adr/`.
A `README.md` index table in that folder gets a row for each new ADR.

## Spec methods

Another plugin from this marketplace can offer a different way to write or review a spec.
It ships an `sdlc-method.json` at its root with a `method` id, a `requires` plugin id or `null` and a list of `handoffs`, each a `stage` (`intent`, `spec`, `plan` or `review`), a `when` line and an `offer` slash command with an optional `{target}` placeholder.
`/pro-ai-sdlc:intent`, `/pro-ai-sdlc:spec`, `/pro-ai-sdlc:plan` and `/pro-ai-sdlc:review` run `scripts/methods.py` for their stage and offer each printed line once as a yes or no question.
With no method installed it prints nothing and the commands run as they always have.
The file is read as data from enabled installs that cover the repo, only when the `pro-dev-skillset` marketplace points at its github repo.
The decision is in [ADR-0007](../../docs/decisions/0007-spec-method-plugins.md).

## Agents

Each declares its model in frontmatter by role.

| Agent | Model | Job |
|---|---|---|
| `researcher` | haiku | read-only exploration |
| `verifier` | sonnet | independent check after a build |
| `simplifier` | sonnet | trims what the diff added |
| `reviewer` | opus | adversarial gate against REVIEW.md |

## Hooks

All four ship in warn mode: a flagged call is logged and announced, then allowed.
They read `~/.claude/hooks/mode` and `~/.claude/hooks/mode.<hook>` (`warn` or `enforce`), set `CLAUDE_GUARD_DIR` to move that folder, and log to `warn.log` in it.

- `protect-tests` blocks test-file edits while `.claude/fix-mode` (or the sample repo's `.claude/.fix-task`) exists or `SDLC_TASK_KIND=fix` is set.
- `plan-sync` is a Stop hook that flags code changed with no plan update (`plan.md`, `plan-<id>.md` or `plans/*.md`) and a `## Done` gone stale: when a plan's `## Done` holds `Done as of <sha>` and code changed after that sha, it names both shas. In enforce mode it blocks once and honours `stop_hook_active`. The stale check enforces only when its own mode file, `mode.stale-done`, says so.
- `production-gate` flags a push to the default branch, a production deploy, a publish, a PR merge and a release; in enforce mode it asks, and `RELEASE_APPROVAL=1` in the starting environment lets it through.
- `change-id` flags a `git commit -m` on a branch named for a change id (`PDS-51/build`) whose subject does not start with that id (`PDS-51: `); in enforce mode it denies. A commit on any other branch, or one whose message comes from an editor, `-F`, `-C` or `--no-edit`, is not read. It enforces only when its own mode file, `mode.change-id`, says so ([ADR-0026](../../docs/decisions/0026-change-ids.md)).

A payload the hooks cannot parse is logged and allowed.

The hooks need `python3` on the PATH.
Without it a hook command errors, which Claude Code reports as a non-blocking hook error, so nothing is blocked.
