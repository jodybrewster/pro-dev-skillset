# pro-typescript capability map

What an experienced staff TypeScript engineer is responsible for, which parts this plugin covers and which parts it does not.
Not loaded by any skill automatically.
Statuses describe what is written, not how well it works: the Demonstrated column stays "not yet" until a live eval run is recorded.

## Scope

A staff TypeScript engineer owns the type design of a codebase, the strictness of its compiler settings, how its modules build and resolve, how its Node services behave in production, how a monorepo is laid out and released, the contracts between client and server and the tests that keep them true.
Framework-specific work (Next.js, Astro, TanStack) and data layer design belong to stack plugins.

## Core responsibilities

1. Type system design: unions, branded types, generics, inference and declaration output.
2. Compiler strictness and migration of existing code to it.
3. Runtime validation at trust boundaries and API contracts.
4. Module systems and packaging: ESM, CommonJS, `exports`, dual packages.
5. Node runtime behaviour: promises, cancellation, streams, shutdown, configuration, logging.
6. Event loop, CPU and memory diagnosis of a live Node process.
7. Monorepo architecture, dependency hygiene, task caching and release flow.
8. Type-check and build performance.
9. Testing strategy at the type and contract level.

## Specialist disciplines

- Library authoring (public API surface, declaration emit, compatibility policy).
- Build tooling (bundlers, transpilers, source maps).
- Runtime variants (Bun, Deno, edge runtimes) and their module and API differences.
- Code generation (OpenAPI clients, schema-to-type tools).
- Worker threads and process models.

## Advanced workflows

- Strictness migration with a ratchet in a repo that cannot freeze.
- Latency spike diagnosis from loop delay through CPU profile to a named blocking call.
- Contract drift investigation across a rolling deploy.
- Monorepo cache correctness: finding a miss and a stale hit.

## Supporting tools

`tsc` with `--extendedDiagnostics`, `--generateTrace` and `--explainFiles`, `@typescript/analyze-trace`, Zod or Valibot, `perf_hooks`, `--cpu-prof`, heap snapshots, diagnostic reports, pnpm, Turborepo or Nx, changesets and the `typescript-reviewer` agent.

## Authoritative references

- TypeScript handbook, tsconfig reference and the TypeScript performance wiki.
- Node.js API documentation and CLI reference.
- pnpm and Turborepo documentation.
- Per-skill `sources.md` files list pages used and what was not verified.

## Coverage

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Unions, branded types, exhaustiveness, `satisfies` | typescript-modelling, modelling-patterns.md | shipped | typescript-modelling-fires | not yet |
| Strict flags and what each catches | typescript-modelling, strict-config.md | shipped | typescript-modelling-fires | not yet |
| Strictness migration of a large codebase | typescript-modelling, strictness-migration.md | shipped | typescript-hard-strict-migration-constraints | not yet |
| Runtime validation at boundaries | typescript-modelling, runtime-validation.md | shipped | typescript-modelling-fires | not yet |
| API contracts, drift, breaking changes | typescript-modelling, api-contracts.md | shipped | typescript-hard-contract-drift-ask-for-evidence | not yet |
| Generics, inference, type tests | typescript-modelling, advanced-types-and-type-performance.md | shipped | none | not yet |
| Type-check performance diagnosis | typescript-modelling, advanced-types-and-type-performance.md | shipped | none | not yet |
| Promises, cancellation, retries, streams | node-runtime, async-and-cancellation.md | shipped | node-runtime-fires | not yet |
| ESM, CommonJS, `exports`, dual packages | node-runtime, esm-and-packaging.md | shipped | none | not yet |
| Shutdown, config, logging, OpenTelemetry | node-runtime, operations.md | shipped | none | not yet |
| Event loop, CPU and memory diagnosis | node-runtime, diagnosing-event-loop-and-memory.md | shipped | node-hard-loop-delay-gc-red-herring | not yet |
| Hand-off of non-Node faults (database) | node-runtime stay-quiet rules | shipped | typescript-hard-db-deadlock-is-not-a-node-problem | not yet |
| Workspace layout and dependency direction | typescript-monorepo, workspace-layout.md | shipped | typescript-monorepo-fires | not yet |
| Source or built consumption, references, task runners | typescript-monorepo, boundaries-and-builds.md | shipped | typescript-monorepo-fires | not yet |
| Dependency drift, cache misses and stale hits, CI | typescript-monorepo, dependencies-and-ci-diagnosis.md | shipped | none | not yet |
| Whether to use a monorepo | typescript-monorepo, dependencies-and-ci-diagnosis.md | shipped | none | not yet |
| Fresh-context review of a TypeScript diff | typescript-reviewer agent | shipped | none | not yet |
| General testing strategy, test design, TDD | pro-testing and pro-execution | out of scope | none | not yet |
| Next.js and Astro behaviour | pro-nextjs and pro-astro | out of scope | typescript-nextjs-caching-stays-quiet | not yet |
| TanStack Query, Router and Start | pro-tanstack | out of scope | none | not yet |
| Prisma, Drizzle, SQL design | pro-data | out of scope | typescript-hard-db-deadlock-is-not-a-node-problem | not yet |
| Library authoring and public API policy | partial in boundaries-and-builds.md and exports notes | gap | none | not yet |
| Bundlers, transpilers and source maps | one build tools note in esm-and-packaging.md | gap | none | not yet |
| Bun, Deno and edge runtime differences | none | gap | none | not yet |
| Worker threads and process models | mentioned as a fix in async-and-cancellation.md | gap | none | not yet |
| Security of the Node dependency chain (install scripts, lockfiles) | none | gap | none | not yet |
| Codegen pipelines for contracts | principles in api-contracts.md, no tool-specific guide | gap | none | not yet |

Counts: 17 shipped, 0 optional upstream, 6 gap and 4 out of scope, with 0 demonstrated.
There is no upstream bridge row for TypeScript; none was found worth pinning on 2026-12-28 and none was searched exhaustively.

## Ranked gaps and what closing each takes

1. Evidence for shipped references with no case: `esm-and-packaging.md`, `operations.md`, the advanced types note and the dependency and CI note.
   One hard case each with a fixture.
2. Worker threads and process models: a reference on when to leave the main thread, message passing cost, pool sizing and shutdown, with a worked CPU-bound example.
3. Library authoring policy: public API surface, semver rules for types, declaration snapshot testing and deprecation flow.
4. Dependency chain security: install scripts, lockfile review, provenance and a policy for adding packages.
   Needs a check against the package manager's current features.
5. Bundlers and source maps: a decision guide for choosing and debugging build output.
6. Runtime variants: Bun, Deno and edge differences, to be verified against each project's current documentation.
7. Live runs: no case has been run against a model.
