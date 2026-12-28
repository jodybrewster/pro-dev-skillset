---
name: typescript-monorepo
description: Use to design or repair package boundaries in a TypeScript monorepo - "pnpm workspace", "npm workspaces", "Turborepo", "Nx", "project references", "internal package", "published package", "shared tsconfig base", "app imports another app", "dependency direction", "circular dependency between packages", "build vs source exports", "changesets", "versioning in a monorepo", "turbo cache miss", "stale remote cache". Covers workspace layout, what may depend on what, how packages build and export and how releases are versioned. Not for compiler strictness or type design (typescript-modelling), Node runtime behaviour or ESM packaging of one package (node-runtime), framework routing (pro-nextjs, pro-astro), system-level service boundaries (pro-architecture:solution) or a one-package repo.
---

# TypeScript monorepo

## Overview

A monorepo keeps many packages in one repository so they change together.
It only pays off when the boundaries are real: each package has a public surface, a declared set of dependencies and a direction in which dependencies may point.
Without those, it is a single codebase with extra build steps and one app importing another app's internals is the usual first symptom.

## When to use

- A workspace is being created or split out of a single package.
- An app, service or package imports a file from another package's `src` or from another app.
- The build is slow, the cache misses or the order of builds is wrong.
- Two packages import each other.
- A shared tsconfig, ESLint or test config is copied into every package.
- Releases need versioning, a changelog or publishing to a registry.

## When to stay quiet

A repo with one `package.json` needs none of this.
A question about one tsconfig flag is `typescript-modelling`.
Module format and `exports` inside a single package are `node-runtime`.
Framework behaviour is `pro-nextjs` or `pro-astro`.
Service-to-service boundaries at runtime, data ownership and deployment topology are `solution-architecture` in `pro-architecture` when it is installed.

## Evidence collection

1. List the workspaces from `pnpm-workspace.yaml` or the `workspaces` field, plus `turbo.json` or `nx.json`.
2. Build the dependency graph from each package's `dependencies`, `devDependencies` and `peerDependencies`, then add the imports that bypass it: relative paths that leave the package, `paths` aliases in tsconfig and imports of `src` from another package.
3. Classify each package: app (deployed), service, library, tooling, config.
4. Read the shared configs: the root tsconfig base, lint config, test config and CI.
5. Note how packages are consumed: source (the consumer's bundler compiles it) or built output (`dist` through `exports`).
6. Ask at most four questions: which packages are deployed and by whom, which are published outside the repo, the team ownership per package and the tool the team will keep (pnpm, npm, Turborepo, Nx).

## Procedure

1. Write the layering rule down as a short table: which kinds of package may depend on which ([workspace-layout.md](workspace-layout.md)).
2. Find violations in the graph, including the ones that bypass `package.json`: apps importing apps, libraries importing apps, cycles.
3. Fix each violation by moving the shared code down into a library with a public entry point, not by adding the missing dependency.
4. Decide per library whether it is consumed as source or as a build output ([boundaries-and-builds.md](boundaries-and-builds.md)).
5. Share config through one base per concern and a small package per config kind.
6. Enforce the rules mechanically: lint boundaries, `exports` maps that hide internals and a CI check on the graph.
7. Choose the release model: internal-only packages need no versions; published packages use a version tool such as changesets ([boundaries-and-builds.md](boundaries-and-builds.md)).

## Decision criteria

- Dependencies point from apps toward libraries, never sideways between apps.
- A package earns existence by a boundary: a different owner, a different consumer, a different release or a different runtime.
- Consume internal libraries as source when every consumer shares a bundler and the speed matters; build them when a consumer cannot compile TypeScript or the package is published.
- Fewer, larger packages beat many tiny ones until a boundary demands the split.
- A rule that is not checked by a tool will be broken within a quarter.

## Worked example

Fictional repository Fernhill Labs runs `turbo run build` on every pull request and the cache never hits in CI although the code did not change.
`turbo run build --dry=json` on two runs of the same commit shows one package whose hash input differs: `packages/config/src/build-info.ts`, a file a postinstall script rewrites with the current time.

Fix: stop writing the timestamp into a tracked source file.
Generate it at deploy time into an ignored directory or read it from the CI environment, exclude the generated path from the task's inputs and keep the environment variables that really change output declared.
Pin the Node version and the package manager version in CI so the global hash stays stable.
Verify by running the dry run twice on one commit and seeing identical hashes, then by changing one source file and seeing only the affected tasks move.

## Difficult case

Two apps need the same data types, but those types also describe a database row the backend owns.
Putting the row type in a shared package couples both apps to the table.
Define the contract once as a schema in a `contracts` package that describes the API, map the row to it in the backend and let the apps depend on the contract only.
When teams disagree on ownership, name one owner in `CODEOWNERS` for the package.

## Deeper references

- Whether to have a monorepo at all, dependency drift, a cache that misses or serves stale results and CI strategy: [dependencies-and-ci-diagnosis.md](dependencies-and-ci-diagnosis.md).

## Failure modes to avoid

- Relative imports that cross a package boundary, or `paths` aliases that point into another package's `src`.
- A catch-all `shared` or `utils` package that everything imports and that imports everything.
- Circular dependencies hidden because the build only type-checks one direction.
- Hoisting accidents: a package uses a dependency it never declared because another package installed it.
- Publishing a package whose `exports` points at `src` or whose `dependencies` use `workspace:` ranges that were not rewritten.
- Running every task on every change instead of the affected set.
- A root tsconfig that every package extends and also overrides, so no one knows the real settings.

## Verification

- The dependency graph has no cycles and no edge from an app to another app.
- A package that is not listed in a consumer's `package.json` cannot be imported by it (strict install mode in pnpm helps).
- A clean checkout builds in the order the graph requires with an empty cache.
- Changing one library triggers builds and tests only for its dependents.
- For each published package, `npm pack --dry-run` lists only intended files and a consumer outside the repo can install it.
- Lint fails on a new cross-boundary import.

## Output

Report the package table with kind and owner, the dependency rules, the violations with `file:line`, the fix order and the checks added.
Send finished changes to the `typescript-reviewer` agent for a fresh read.
Sources checked are in [sources.md](sources.md).
