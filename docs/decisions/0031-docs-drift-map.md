# ADR-0031: A per-repo code-to-docs map warns on push when mapped code changes without its doc

Date: 2026-12-28

## Status

proposed

Decided by: the maintainer.
Amends ADR-0021 for repos that opt in.

## Context

ADR-0021 removed `docs-before-push.py` because it blocked every push that touched code unless a fixed list of key docs also changed, ignored warn mode and offered no honest way through.
Doc freshness then became a judgment step in `pr-check`, which runs only when a person or a loop runs it.
Repos that use pro-dev still see docs fall behind the code, and the judgment step cannot be run from a plain push or from CI.

## Decision

A repo opts in by listing code-to-docs pairs in `docsDrift.map` of its committed `.claude/pro-dev.json`.
`docs-drift-guard.py` in pro-quality acts on `git push`, `gh pr create` and `az repos pr create`.
It names a pair only when a file matching the pair's `code` globs changed and no file matching its `docs` globs did.
It differs from the removed hook in four ways:

- No map means no check, and an entry names one area and one doc, not every doc the repo has.
- It follows the guard convention: warn by default and enforce through `mode.docs-drift`.
- A `docs-drift-allow: <reason>` line in a commit message of the range is the honest way through for a change that needs no doc change.
- It reads the map at the merge base and at the tip, so a branch cannot drop its own rule.

`/pro-quality:docs-drift` proposes the map and copies a standard-library check script into the repo for the mechanical checks that CI can run: settings against the example env file, routes against the API doc, dead links and paths, `npm run` names and generated docs.
`/pro-egm:drift` stays the prose review and is not rebuilt.

## Consequences

A repo that never writes a map sees no change.
A mapped repo can push with stale docs in warn mode; the finding is logged and shown to the agent.
A map that is too broad is satisfied by any doc edit and one that is too narrow is cleared with the trailer too often: `docs/enforce-mode.md` reads the cleared share before the gate moves to enforce.
The guard checks that a mapped doc changed, never that it is right: the judgment step in `pr-check` and `/pro-egm:drift` still do that.
