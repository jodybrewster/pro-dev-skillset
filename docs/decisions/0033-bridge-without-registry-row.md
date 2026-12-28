# ADR-0033: A bridge may have no registry row when the upstream skills live in the project's dependencies

Status: proposed
Date: 2026-12-28
Decided by: the maintainer

## Context

ADR-0006 says every bridge engine is a row in `plugins/pro-core/registry/engines.json`, so `/pro-core:pro-dev` can detect and install it.
TanStack Intent is different.
Its skills ship inside the project's own npm dependencies and the CLI reads them from `node_modules`, matched to the installed version.
Nothing is installed into the agent's skill folders, so a registry row would have nothing to detect and nothing to install.

## Decision

A bridge whose upstream skills ship inside the project's own dependencies names no registry row.

- Its `SKILL.md` says in the body that it has no registry row.
- It never runs an upstream command without asking the person first, because an `npx` run downloads and executes a package from npm.
- It is listed in the `ROWLESS_BRIDGES` set in `tests/check.mjs`.

The first such bridge is `tanstack-intent-bridge`.

## Consequences

The `bridges` check no longer needs a registry row for these bridges.
It instead checks that each one exists, appears nowhere in `engines.json` and says in its body that it has no row and asks before running `npx`.
A bridge that installs anything into the agent's skill folders is not rowless and needs a row as before.
Reverse it if `/pro-core:pro-dev` learns to manage project-local dependencies.

## Enforced by

- [`tests/check.mjs`](../../tests/check.mjs) `ROWLESS_BRIDGES` and `checks.bridges`.
