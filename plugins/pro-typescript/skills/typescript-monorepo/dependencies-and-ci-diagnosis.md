# Dependencies, cache behaviour and CI in a monorepo

Depth for [SKILL.md](SKILL.md).
Layout and edges are in [workspace-layout.md](workspace-layout.md) and task runner basics in [boundaries-and-builds.md](boundaries-and-builds.md).
This note covers dependency drift, diagnosing a cache that misses or lies and the decision to have a monorepo at all.
Tool behaviour as documented on 2026-12-28; check the current pages.

## Should this be a monorepo

| Question | Monorepo helps when | Leave it when |
| --- | --- | --- |
| Do packages change together | one change often spans packages and needs one review | packages release on unrelated schedules with separate owners |
| Is code shared | several apps use the same internal library | nothing is shared yet |
| Who owns CI | one platform team can run the task graph | no one will own the tooling |
| Scale | the checkout and CI stay fast with caching | the repo is so large that clone and indexing hurt and no sparse checkout exists |
| Access | everyone may read all code | access must be segregated by team or customer |

A monorepo with no one maintaining the task graph is slower than separate repositories.
Name the owner of the tooling before recommending the move.

## Dependency hygiene

- One version of each third-party dependency across the workspace by default.
  With pnpm, a catalog in `pnpm-workspace.yaml` and the `catalog:` protocol in each `package.json` keep ranges in one place.
  An exception is a decision with a reason, not drift.
- Declare every import in the package that uses it.
  A phantom dependency works because a hoisted copy exists and breaks when the layout changes.
  A strict linker (pnpm's default) makes this fail early; do not loosen hoisting to silence one error without finding the missing declaration.
- Internal dependencies use the workspace protocol so a local link is explicit and the publish step rewrites it.
- Peer dependencies belong to libraries that must share one copy of a framework; check that the app provides a compatible version.
- Overrides for a security fix go in one place with a comment and a removal condition.
- Review the lockfile diff in pull requests; a large unexpected change means a range moved.
- Run a dedupe or duplicate-package check and a vulnerability audit in CI with a named owner of the results.

## Cache that misses

Symptom: every run rebuilds although nothing changed.
Evidence to gather, in order:

1. A dry run in JSON (`turbo run build --dry=json`) lists each task's hash inputs and whether it would hit.
   Compare two runs of the same commit; the differing input is the culprit.
2. A run summary (`--summarize`) records inputs per task for later comparison.
3. Common causes: an input that changes every run (a timestamp or version file written into the package), an environment variable that differs between machines and is declared, a generated file inside the input globs, an absolute path in the output, lockfile churn that changes the global hash.
4. Fix by narrowing inputs, excluding generated files, declaring only the environment variables that really affect output and pinning the tool and Node versions in CI.

## Cache that lies (stale hit)

Symptom: a change is not reflected in the build or a test passes on cached results when it should fail.
Causes and checks:

- An input missing from the task definition, such as a config file outside the package or a file read at build time.
  Add it to the inputs for that task.
- An environment variable that changes output but is not declared.
  In Turborepo's default strict mode a task sees only the variables in `env` and `globalEnv`.
  Those are the ones hashed, so an undeclared variable is hidden from the task and a stale hit is unlikely.
  In loose mode (`--env-mode=loose`) every variable reaches the task but an undeclared one is not hashed, which is how a stale hit happens.
  Declare the variable in `env` for the task, or in `passThroughEnv` only when it must be available and does not change the output.
  Check which mode the pipeline runs in.
- A task that writes outside its declared outputs, so the cache restores less than the task made.
- A test with network or time dependence being cached as a pass.
  Mark such tasks as not cacheable or make them hermetic.
- A secret embedded in build output and shared through a remote cache.
  Remote caches hold artifacts; agree on where they live and who can read them.

To prove a stale hit, clear the cache for one task, rebuild and compare outputs.
To prove the fix, change the suspected input and see the hash move.

## CI strategy

- Run the affected set against the merge base on pull requests (`--affected` in Turborepo or the equivalent filter) and the full set on the default branch.
- Fetch enough git history for the merge base; a shallow clone makes the affected set empty or everything.
- Run lint, type check, unit tests and build as separate tasks so a failure names one cause and caches independently.
- Shard long test suites by package, not by arbitrary file lists, so the cache applies.
- Keep the Node and package manager versions in `engines` and `packageManager` and use the same in CI and locally.
- Measure the pipeline: total time, time spent on cache hits and the longest task chain in the graph.
  The critical path, not the number of tasks, sets the wall time.

## Releases

- Published packages need a changelog and version rule: a change-tracking file per pull request (a changesets-style flow) or a conventional commit flow, one chosen for the repo.
- Provenance and a trusted publishing setup in the registry reduce token risk; check the registry's current documentation for how to enable them.
- Bump dependents when a dependency's public API changes; a "patch" that breaks a consumer is a release failure.
- A release candidate from the default branch is built once and promoted, not rebuilt per environment.

## Failure modes

- Declaring everything as an input so the cache never hits.
- Declaring nothing so it never misses.
- Loosening the package manager's strictness to fix one import.
- An internal package that deep-imports another's `src` and bypasses its `exports`.
- Filters that skip the dependents of a changed package.

## Checks

1. Two runs of the same commit give the same hashes.
2. Changing one input file moves exactly the expected task hashes.
3. A package that lacks a declared dependency fails to install or lint, not at runtime.
4. A shallow CI checkout still computes the affected set.
5. A published tarball contains only the files and entry points intended (`npm pack --dry-run`).
