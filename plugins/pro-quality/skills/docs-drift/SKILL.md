---
name: docs-drift
description: Use when asked to stop documentation drifting from the code, keep docs in step across a repo or its repos, or set up a docs check - maps code areas to the docs that describe them, warns on git push and PR create when code changed and its doc did not, writes a repo-local check script for settings vs the example env file, routes vs the API doc, dead paths and npm scripts in docs and stale generated docs, and records it in CONSTRAINTS.md and CI
---

# Docs drift

Docs drift when code changes and nobody touches the page that describes it.
Three layers catch it, each cheaper than the one after.
Do not build a fourth.

1. The push guard (`scripts/docs-drift-guard.py`, a hook that ships with pro-quality) reads a code-to-docs map and warns when a push or a PR create carries code with none of its docs.
2. The check script (`templates/docs-drift-check.py`, copied into the repo) runs mechanical checks in CI: settings, routes, dead paths, npm scripts and generated docs.
3. `/pro-egm:drift` reviews design docs against the code in prose, now and then.
   It needs a person's read and an engine, so it is periodic and never a gate.

`/pro-quality:docs-drift` sets layers 1 and 2 up in a repo.
The config for both lives in `docsDrift` in `.claude/pro-dev.json`, which the repo commits, so every clone and every machine with pro-quality gets the same rules.

## The map

```json
{
  "docsDrift": {
    "map": [
      { "code": ["apps/web/app/api/**"], "docs": ["docs/architecture/api.md"], "exclude": ["**/*.test.ts"] },
      { "code": ["apps/web/lib/server/env.ts", ".env.example"], "docs": ["docs/operations/settings.md"] }
    ]
  }
}
```

Each entry says: if a file matching `code` changes in the outgoing commits and no file matching `docs` changes, name the code and the doc.
`code`, `docs` and `exclude` take one glob or a list.
Globs start at the repo root and use forward slashes: `*` stays in a folder and `**` crosses folders.
A repo with no map is left alone.

How the guard decides, in order:

- It acts on `git push`, `gh pr create` and `az repos pr create`, so a GitHub or an Azure DevOps remote both work.
- The range is the merge base with the default branch up to the pushed tip, the same range the floor guard reads.
- The map is read at the merge base and at the tip and both count, so a branch cannot drop a rule to pass.
- A code file counts when it matches `code` and not `exclude`. A deleted file counts too.
- An entry is satisfied when any changed file matches one of its `docs` globs.
- A line `docs-drift-allow: <reason>` in a commit message of the range clears the findings. The reason is required.
- Warn mode, the default, logs to `warn.log` and tells the user and the model. Enforce mode denies the command.

The mode follows the floor guard convention: a `mode.docs-drift` file, then `mode`, in `~/.claude/hooks` or `CLAUDE_GUARD_DIR`, holding `warn` or `enforce`.
CI can run the same rule with `python3 <plugin>/scripts/docs-drift-guard.py --check --base origin/main`, which exits 0 clean, 1 findings and 2 could not run.

## Proposing a map

Map code to the doc that describes it, never to a whole docs folder, because a loose map is satisfied by any unrelated doc edit and teaches nobody anything.

- Look for pairs by name and content: an API doc and the route folder, a settings or operations page and the env validation file, a data-model page and the schema or migrations, an architecture page and the top-level app folders.
- Read the doc headings and the code folders to confirm the pair is real before proposing it.
- Keep the map short: five to eight entries cover most drift. Prefer a narrow `code` glob and use `exclude` for tests, stories and fixtures.
- An area with no page that covers it is a finding to report, not an entry to invent.

## Mechanical checks

Pick only the checks that have a clear target in this repo, because each must have few false positives.

- `env`: names the code reads (`process.env.NAME` or the repo's own pattern) against the names in the example env file.
- `routes`: route files (`next-app`, `next-pages` or a regex for another framework) against the path list in an API doc.
- `paths`: relative links and inline-code paths in the docs that point at a file that is gone. Paths in fenced blocks are skipped.
- `scripts`: `npm run <name>` in the docs against the scripts in the package files.
- `generated`: runs the repo's own docs generator and fails when its output differs from git. It runs only with `--generated` because it executes a command.

The full config of each check is in the header of the script.
Run it without `--generated` first.
Fix the real findings before turning it on in CI, or list the known ones in the entry's `ignore` so the first CI run is green.

## Recording it

The check script is a check the repo runs, so it goes in `CONSTRAINTS.md` like the others.
Prove it first as the constraints skill says: make a temporary edit that breaks a rule (rename an env name in the example file, or add a dead path to a doc), run the script, expect exit 1, undo the edit and expect exit 0.
Only then add the row `| Docs | maximum 0 docs drift findings | python3 scripts/docs-drift-check.py | CI |` to the Enforced with numbers table.
A script that passes its violation goes under Not enforced instead.
The push guard is not a row: it is a hook that warns and its rule is the map.

## What this skill never does

- It never commits, stages or pushes.
- It never writes a doc to satisfy the check. A missing doc is reported.
- It never edits `docsDrift` entries to make a failing change pass.
- It never builds a prose checker: `/pro-egm:drift` is that.
