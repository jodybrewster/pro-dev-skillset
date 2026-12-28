---
description: Set a repo up against documentation drift - a code-to-docs map for the push guard, a repo-local check script, a CONSTRAINTS.md row and a CI step. Never commits.
argument-hint: '[refresh]'
allowed-tools: Read, Glob, Grep, Write, Edit, Bash(git status:*), Bash(git rev-parse:*), Bash(git ls-files:*), Bash(git log:*), Bash(ls:*), Bash(test:*), Bash(python3:*), Bash(npm run:*), Bash(node:*)
---

Use the `docs-drift` skill. If `$ARGUMENTS` is `refresh`, read `docsDrift` in `.claude/pro-dev.json` and `scripts/docs-drift-check.py` first and update them instead of starting over.

1. Inspect the repo. Read `CLAUDE.md`, `AGENTS.md`, `README.md`, the `docs/` tree, the package scripts, the env validation file and the example env file, the route folders and the CI file (`.github/workflows/`, `azure-pipelines.yml` or `.azuredevops/`). Say in one sentence what you found, for example "Next.js app, docs in docs/, env in apps/web/lib/server/env.ts, GitHub Actions".

2. Propose the map as the skill says: a short list of `code` globs paired with the one doc that describes each, with the reason for each pair. Show it. Ask at most two questions, one at a time, each with a default: which pairs to drop or add (default: keep all) and whether to add the check script (default: yes when at least one mechanical check has a target). Wait for each answer.

3. Choose the mechanical checks that have a target here: `env`, `routes`, `paths`, `scripts` and `generated`. Build their `docsDrift.checks` entries from what you read, never from a guess.

4. Show the exact `docsDrift` JSON and wait for a yes. Then merge it into `.claude/pro-dev.json`: read the file, keep every other key (`answers` and the rest) as it is and write it back with two-space indent. A symlinked `.claude` folder or a file that is not valid JSON is a stop: report it and write nothing.

5. When the check script is wanted, copy `templates/docs-drift-check.py` from the pro-quality plugin to `scripts/docs-drift-check.py` in the repo unchanged. Run `python3 scripts/docs-drift-check.py` and report the findings. Do not fix docs to make it pass unless the user asks. Prove the check as the skill says, then add its row to `CONSTRAINTS.md` in the Enforced with numbers table when the repo has one (offer `/pro-quality:constraints` when it does not).

6. Add the check to the repo's CI checks stage when you can find the file: one step that runs `python3 scripts/docs-drift-check.py`, next to the existing lint or test step and in the same style. Add a `--generated` step only when a `generated` entry exists. When the file is not found or the stage is unclear, print the step for the user to place and change nothing.

7. Tell the user the push guard is active in warn mode as soon as the map is committed, how to enforce it (`mode.docs-drift` holding `enforce` in `~/.claude/hooks`) and that `/pro-egm:drift` covers the prose review. Do not commit, stage or push. Report the files written, with paths relative to the repo root.
