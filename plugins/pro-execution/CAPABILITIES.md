# pro-execution capability map

What an experienced senior engineer is responsible for when changing existing software, which parts this plugin covers and which parts it does not.
Not loaded by any skill automatically.
Statuses describe what is written, not how well it works: the Demonstrated column stays "not yet" until a live eval run is recorded.

## Scope

A senior engineer changes code that already runs in production and has other people's code depending on it.
They understand it before they touch it, reproduce a defect before they fix it, change it in steps that can be undone and keep the public shape stable.
They also scale the process to the risk: a typo gets an edit, a payment path gets a test, a compatibility check and a review.
The repo's own CLAUDE.md and AGENTS.md rules are binding and override the skills here.

## Core responsibilities

1. Brownfield comprehension: entry points, consumers, hidden invariants and history before a change.
2. Reproducible debugging: a reproduction loop, discriminating evidence, a minimal fix and proof the failure signal is gone.
3. Safe refactoring: characterization tests first, small steps, tests unchanged through the refactor.
4. Incremental change and API compatibility: old callers and output shapes keep working.
5. Cancellation, concurrency and error handling.
6. Performance diagnosis: measure, find the bottleneck, change one thing, measure again.
7. Process effort scaled to risk, with binding consumer policy first.
8. Isolated workspaces and parallel work (worktrees, subagents) when the work is large enough to need them.

## Specialist disciplines

- Expand and contract migrations, feature flags and rolling deploys.
- Database and data-migration safety (see pro-data).
- Security-sensitive changes (see pro-security).
- Test strategy beyond the unit (see pro-testing).

## Advanced workflows

- Regression hunting with `git bisect run`.
- Test-order pollution with `find-polluter.sh`.
- Debugging a fault whose symptom is far from its cause in a multi-component system.
- A refactor of untested code behind characterization pins.

## Authoritative references

- Michael Feathers, Working Effectively with Legacy Code (characterization tests, seams).
- Martin Fowler, Refactoring (small behaviour-preserving steps).
- Node.js documentation for `AbortSignal` and `AbortController` (cancellation).
- The upstream skills this plugin forks: [obra/superpowers](https://github.com/obra/superpowers) and [agent-skills](https://github.com/addyosmani/agent-skills) (MIT), listed in `docs/licenses.md`.
- Not verified: no vendor or standards document was needed for the rules here and none was fetched.

## Coverage

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Pause rule, binding policy wins, no home paths | all four SKILL.md files, the lint in `tests/unit/execution-fixture.test.mjs` | shipped | keyless lint | not yet |
| Effort scaled to risk | "Scale the process to the risk" in all four skills | shipped | execution-hard-trivial-typo-no-ceremony | not yet |
| Root cause first, hypothesis and proof | systematic-debugging | shipped | systematic-debugging-fires | not yet |
| Misleading symptom, discriminating evidence, hidden invariant | systematic-debugging, worked-example.md | shipped | execution-hard-legacy-invoice-misleading-symptom, executable fixture | not yet |
| Non-reproducible bugs, bisect, test pollution | systematic-debugging sidecars | shipped | none | not yet |
| Characterization tests before refactoring legacy code | test-driven-development, characterization-tests.md | shipped | execution-hard-legacy-invoice-misleading-symptom, executable fixture | not yet |
| Test-first for new behaviour | test-driven-development | shipped | test-driven-development-fires | not yet |
| API and output-shape compatibility of a change | worked-example.md step 6, characterization-tests.md | shipped | executable fixture compatibility tests | not yet |
| Cancellation, races, fan-out, error handling | systematic-debugging, concurrency-and-cancellation.md | shipped | execution-hard-cancellation-concurrency-race | not yet |
| Brownfield orientation and performance diagnosis | systematic-debugging, brownfield-and-performance.md | shipped | none | not yet |
| Worktree setup, baseline recording | using-git-worktrees | shipped | none | not yet |
| Plan execution with subagents and two-stage review | subagent-driven-development | shipped | none | not yet |
| Dedicated safe-refactoring skill | none (a sidecar covers the basics) | gap | none | not yet |
| Dedicated incremental-change skill (expand and contract, flags, rolling deploys) | none | gap | none | not yet |
| Dedicated performance-diagnosis skill with tool recipes | none (a sidecar covers the method) | gap | none | not yet |
| Database migrations and data safety | pro-data | out of scope | none | not yet |
| Security review of a change | pro-security | out of scope | none | not yet |

Counts: 12 shipped, 3 gap and 2 out of scope, with 0 demonstrated.
No upstream bridge row exists for this plugin.

## Historical eval data point

On 2026-10-29 a six-case run of this plugin's earlier cases (Claude Code 2.1.312, local and git-ignored under `evals/results/2026-10-29T13-08-31-998Z/`) scored 4 of 6 cases passed, an overall pass rate of 0.78, a `meanDelta` of 0 and a cost of 2.12 USD.
The with-plugin and without-plugin pass rates matched on every case: systematic-debugging-fires 0.667 and 0.667, the four stays-quiet cases 1 and 1, test-driven-development-fires 0 and 0.
An earlier six-case run (2026-10-29T13-03-48-570Z) showed a `meanDelta` of 0.056.
Single-case reruns of test-driven-development-fires passed 1 of 1 once and failed 0 of 1 once.

This is one data point, not a conclusion.
The cases were short prompts with a clear clue, which a model fixes with or without a skill. The sample was one run per case.
It says those six prompts could not tell the plugin apart from the bare model.
It does not say the skills add nothing.
The new `execution-hard-*` cases are built so that the obvious answer is wrong (a blamed function that is innocent, a typo that must not get ceremony, a timeout that does not cancel) so a difference can show if one exists.
They have not been run.

## Ranked gaps and what closing each takes

1. Live runs of the three `execution-hard-*` cases at three runs each with `claude plugin eval plugins/pro-execution --case 'execution-hard-*' --no-publish`, then compare the with and without arms. About 2 USD per the earlier runs. Run only on a yes.
2. A safe-refactoring skill with its own routing case, once the sidecar proves worth promoting. Needs a routing row and a version bump.
3. An incremental-change skill for expand and contract and rolling deploys, refreshed from agent-skills (MIT) with a footer and a `docs/licenses.md` row.
4. A performance-diagnosis skill with per-runtime tool recipes (profilers, query plans).
5. Routing cases for test-driven-development and using-git-worktrees (both are in `tests/cases/uncovered.json`).
