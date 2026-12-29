# CLAUDE.md - pro-dev-skillset

Working notes for Claude Code and Codex when editing this marketplace repo itself.
`AGENTS.md` mirrors this file for Codex's project-instruction discovery.
Not user-facing - see [README.md](./README.md) for that.

## What this repo is

`pro-dev-skillset` is a private Claude Code plugin marketplace - a standalone collection of skills, hooks, commands and agents that a user installs into their Claude Code setup.
It is not an app.
It has no UI, no server and no database.
It ships workflow intelligence to Claude Code sessions.
The longer version, the Mieruka bridge and the two use cases it is testing are in [docs/overview.md](./docs/overview.md).

This repo is experimental.
A change needs a branch, green checks and one pull request.
It needs no intent, spec or plan; the `intent/` folder was removed on 2026-11-18 and its history stays in git.
Agents decide routine choices themselves, name them in the PR and keep going without stopping for approval.
Nothing is pushed straight to `main`: the agent opens the pull request and merges it once its checks pass, with no approval needed.
Build in a worktree on one branch so parallel sessions do not land commits on each other's branches.
Nothing in this repo or on its PRs names the maintainer or records who said what in chat: ADRs, docs, code comments, the roadmap, commit messages and PR bodies state the problem and the decision directly, with no quotes and no "(<name>, <date>)" attributions.
Where a role is needed, write "the maintainer".
Existing quotes are removed when a file is next edited.
A PR is reviewed against [REVIEW.md](./REVIEW.md) and released per [RELEASING.md](./RELEASING.md).

## The loop this repo ships

The AI-native SDLC playbook is the guide and `pro-ai-sdlc` is where it is encoded, so the whole loop works from Claude Code alone in any repo with the plugin installed (it is opt-in and not part of `pro-dev-starter`).
Mieruka runs the same loop too.
Its board and chat start the plugin's commands and its autorun works accepted intents by itself, reading the plugin's templates and rules.
This repo ships the loop but does not run its own changes through it.
The loop commands (`/pro-ai-sdlc:intent`, `/pro-ai-sdlc:spec`, `/pro-ai-sdlc:plan`, `/pro-ai-sdlc:execute`) are used here only when the maintainer asks or when the loop itself is being tested.

## Model selection and delegation

This section is the source of truth for the models and subagents used to develop this repo; [docs/subagents.md](./docs/subagents.md) has the detail.
For subagents that develop this repo it replaces the broader default model split; it loosens no approval rule.
Pick the model for the task and pass `model` as an alias (`opus`, `sonnet`, `haiku`) plus `effort` on every subagent.

- Opus: orchestration, architecture, complex implementation, difficult diagnosis, security-sensitive engineering, synthesis and independent critical review.
- Sonnet: routine implementation, straightforward coding, plugin development, documentation, fixtures and validation.
- Haiku: bounded research, discovery and extraction.

Escalate to Opus when the work needs substantial judgement, has significant consequences or carries unresolved ambiguity.
Fable is never used without the maintainer's explicit approval.

Make a small coherent change directly.
Delegate substantial independent pieces in parallel, with every independent Agent call in one turn.
Add an independent review where it adds real assurance.

The `model:` each shipped agent declares in its frontmatter is a product decision for the people who install the plugin, separate from the policy above: the usual pattern is read-only researchers on haiku, verifiers, simplifiers and documentation writers on sonnet and reviewers, auditors and other judgement-heavy specialists on opus. `pro-egm`'s `goldfish-reviewer` declares `inherit` on purpose so it runs on the host's model.
`pro-ai-sdlc`'s `/pro-ai-sdlc:execute` runs on Opus as the builder and dispatches subagents when a step needs one.

## The laws

- Version-bump law: a content change under `plugins/<name>/` bumps that plugin in both manifests and its marketplace entry, plus `metadata.version`, in the same commit ([ADR-0002](./docs/decisions/0002-version-bump-law.md), [detail](./docs/version-bump-law.md)).
- Hook-loading law: every hook a plugin registers lives in its one `hooks/hooks.json` and every script a hook runs exists and is tracked by git ([ADR-0003](./docs/decisions/0003-one-hooks-json-per-plugin.md), [detail](./docs/hook-loading.md)).
- Codex parity: every skill-bearing plugin also loads under Codex, with harness-neutral prose, standard frontmatter, a version-aligned `.codex-plugin/plugin.json` and a `.toml` per agent ([ADR-0004](./docs/decisions/0004-codex-parity.md), [detail](./docs/codex-parity.md)).
- Command naming: every slash command written anywhere in this repo uses the full `/<plugin>:<command>` form, because Claude Code resolves nothing shorter ([detail](./docs/command-naming.md)).
- Layering: a plugin boundary exists where a real audience ends (core, domain, a layer under a domain, stack) or where a gate needs its own switch; methods are switchable plugins; a skill goes in the narrowest layer whose every user would want it ([ADR-0013](./docs/decisions/0013-plugin-layering.md), proposed).

Other decisions are in [docs/decisions/](./docs/decisions/README.md).

## Plugin layout cheatsheet

```
plugins/<name>/
  .claude-plugin/plugin.json     # name, version, description, dependencies
  .codex-plugin/plugin.json      # Codex plugin manifest, version-aligned
  skills/<slug>/SKILL.md         # frontmatter: name, description; body is the skill
  skills/<slug>/*.md             # optional sidecars referenced from SKILL.md
  commands/<name>.md             # slash commands (frontmatter: description, argument-hint)
  agents/<name>.md               # subagents (frontmatter: description, tools)
  hooks/hooks.json               # ALL hook configs for the plugin, one file (see the hook-loading law)
  .codex-plugin/agents/<n>.toml  # Codex counterpart for each agents/<n>.md (see docs/codex-parity.md)
  LICENSE                        # required when content is forked
```

The `pro-dev-starter` meta-plugin intentionally has no `skills/` - it exists as a dependency aggregator.
Forked content keeps its footer and its row in [docs/licenses.md](./docs/licenses.md).

## Verifying your work

Run before every commit and push.
All must pass - do not commit if any fail.

pr-check timeout: 900

```bash
# 1. Static checks: manifests, frontmatter, version-bump law, routing cases,
#    Codex parity (codex-parity + codex-manifests checks run automatically)
node tests/check.mjs && node tests/eval.mjs --dry

# 1b. Keyless routing gate and the unit tests for the eval tooling (docs/evals.md)
node tests/route-lexical.mjs --min-rank1 70 && node --test tests/unit/*.test.mjs

# 1c. Keyless capability-discovery gate: the real hook over the single-prompt and conversation cases, about 4 seconds (docs/capability-discovery.md)
node tests/discovery-eval.mjs --min-precision 0.9 --min-recall 0.85 --max-fpr 0.05

# 2. Full marketplace + strict validation (Claude)
claude plugin validate . --strict

# 3. Every plugin, strict (the loop CI runs); the subshell exits 1 on the first failure
( for p in plugins/*/; do claude plugin validate "${p%/}" --strict || exit 1; done )
```

Each step must exit 0; the thresholds are the flags in the commands above.
`tests/check.mjs` must report 0 failures; warnings are allowed (an agent with no routing case warns, while a skill with none fails unless it is in `tests/cases/uncovered.json`).
Without an API key `tests/eval.mjs --dry` skips live routing and says so, which is a pass.
Step 2 prints `✔ Validation passed` once and step 3 prints it once for every directory under `plugins/`.
Counts change with every new skill or case, so this file keeps none: put the counts from your own run in the PR body.
CI runs these automatically on PR (see `.github/workflows/`).
The behavioral and plugin evals spend tokens and run on demand; see [docs/evals.md](./docs/evals.md).
Before opening a PR that adds a skill or changes a skill's description or body, remind the person that running those live evals first is best practice, name the command for the plugin it touches (`node tests/run-evals.mjs <plugin>`, plus `node tests/behavioral.mjs <skill> --baseline` when the skill has a behavioral case) and the rough cost.
Run them only when the person says yes; never run them unasked and never block the PR on them.
All must pass before tagging.
The full install test (demo app, `pro-dev-starter` install, Codex smoke test) is in [docs/install-test.md](./docs/install-test.md).

## Ship

`/pro-ship:ship` reads this block.
The marketplace ships as one `tag-release` target, because installs update from `main` (see [RELEASING.md](./RELEASING.md)) and each plugin is tagged `<plugin>--vX.Y.Z`.

```yaml
targets:
  - id: marketplace
    kind: tag-release
    rollback:
      triggers:
        - "a plugin fails to load or its hooks block a session after an update"
        - "claude plugin validate --strict fails on main"
      steps:
        - "`git revert --no-edit <first release commit>^..<last release commit>`"
        - "`git push origin main`"
        - "manual: installs pinned to the previous release's tag already have the old copy"
        - "manual: a new release, if one is needed, goes through /ship with its own bump and tag"
      rto: "one release cycle"
tag_pattern: "*--v*"
last_deploy: tag
changelog: generated
```

## Things Claude gets wrong

- Editing plugin content without a version bump.
  The plugin cache serves the stale copy on update and nothing warns; bump per the version-bump law.
- Declaring a pro-core dependency on a plugin that owns registry rows, which re-enables a pro-core the person disabled; the installer checks for pro-core instead.
- Naming a hook file per concern.
  Claude Code loads only `hooks/hooks.json`, so a hook in any other file never runs and nothing warns ([ADR-0003](./docs/decisions/0003-one-hooks-json-per-plugin.md) records the eight that were found that way).
- Declaring a hard dependency on a plugin from another marketplace.
  An upstream with no `version` resolves to `unknown` and a `*` constraint cannot match it, so the plugin that depends on it fails to load ([docs/troubleshooting.md](./docs/troubleshooting.md)).
  Companions are optional rows in the `/pro-core:pro-dev` engine registry and `/pro-core:pro-dev install` asks about them.
  `templates/install-companions.sh` still works standalone.
- Adding a bridge skill without a row in `plugins/pro-core/registry/engines.json`.
  The `registry` check fails and the row needs a pro-core bump per [ADR-0006](./docs/decisions/0006-engine-registry-and-pro-dev.md).
- Returning `block` from a `Stop` hook without checking `stop_hook_active`, which loops the session ([docs/hook-loading.md](./docs/hook-loading.md)).
- Running `claude plugin install` over an install the person disabled, which turns it back on.
  `plugins swap-starter` did that until pro-core 0.18.1 learned to skip disabled installs.
- Calling a third-party skill that sets `disable-model-invocation` through the Skill tool, which refuses it.
  `/pro-egm:goldfish` 0.1.0 shipped that way and could not start EGM's review loop until 0.1.1 read the skill's `SKILL.md` and followed it, as EGM's own guide says.
- Writing a slash command without its plugin namespace.
  The install command is `/pro-core:pro-dev install`; drop the `pro-core:` and Claude Code has no such command, so typing it does nothing.
  Ten command names are owned by more than one plugin, so a bare name is not even unambiguous.
  The `commandNamespace` check fails on a bare one.
- Naming an upstream skill in a registry row that does not exist upstream.
  The `owl` row asked the skills CLI for `screen-critique` and `perception-laws`, which are this repo's own aggregating forks and have never been upstream skill names.
  The CLI exited 0 having copied four of six, `detect` could never pass and the row reinstalled on every run.
  A new or changed `-s` list is checked against the row's `upstream` catalog before it ships.
- Pointing a registry row at a branch or a bare `owner/repo`.
  It tracks the default branch, so an update pulls upstream changes nobody reviewed.
  Every `skills-cli` row names a 40-character commit and every `npx` row an exact version; the `enginePins` check fails otherwise.
- Writing a home-directory path into a command or doc; use a path relative to the repo root.

More symptoms and fixes: [docs/troubleshooting.md](./docs/troubleshooting.md).
Private repo gotchas (bootstrap through `gh api`, headless folder trust): [docs/private-repo.md](./docs/private-repo.md).
Everything else under `docs/` is indexed in [docs/README.md](./docs/README.md).
