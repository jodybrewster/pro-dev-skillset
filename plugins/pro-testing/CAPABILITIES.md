# pro-testing capability map

Not loaded by any skill automatically.
This file states what a principal quality engineer is responsible for, where this plugin covers it and what is missing.
"Demonstrated" has two parts.
"Fixture" means a keyless, executable example proves the guidance describes a real defect and a test that catches it.
"Live" means a recorded model run showed the skill changing the answer.
Live stays "not yet" until a paid eval run is recorded.
Static checks and routing do not count as either.

## Scope

A principal quality engineer decides what must be proven about a change, at the cheapest level that can see each failure.
They keep a suite honest: it fails when the code is wrong and stays quiet when it is right.
They separate a flaky test from a real defect by finding the cause.
They state what is covered, what is only covered if a tool is installed and what is not covered.
The plugin plans, writes tests and diagnoses.
It never runs load or failure-injection tests against shared or production systems and never invents a measured figure.

## Core responsibilities

1. Risk-based verification strategy for one change.
2. Choosing the test level: unit, contract, integration, end-to-end.
3. Checking that the existing suite would fail on the defect.
4. Contracts and schema compatibility between producers and consumers.
5. Integration and database isolation with deterministic data.
6. Concurrency, races and idempotency.
7. Property-based and mutation testing.
8. Flaky test diagnosis by root cause.
9. Performance baselines and resilience.
10. Honest statement of native, optional and unavailable coverage.

## Entry points

| Entry | Use |
|---|---|
| `/pro-testing:strategy` | Plan the verification for a change |
| `verification-strategy` skill | The procedure, the level table and the coverage states. Sidecars load on demand |
| `vitest` skill | Vitest v4 syntax and patterns for TypeScript React and Next.js |
| `agent-browser` skill | A one-off, interactive browser check |
| `storybook-interactions` skill | Storybook interaction tests |
| `qa-suite` skill | The bridge to the qa-skills library for a whole-project QA setup |
| `/pro-testing:install` | Install or update the engines this plugin owns |

## References

All inside `skills/verification-strategy/`, each read only when its risk applies.

- `contracts.md`
- `integration-and-database.md`
- `concurrency-and-races.md`
- `property-and-mutation.md`
- `flaky-diagnosis.md`
- `performance-and-resilience.md`
- `worked-test-plan.md`
- `sources.md`

## Dependencies and supporting tools

- Native: a project's own test runner. The worked example uses `node:test` on Node 22 and nothing else.
- Optional through the `qa-skills` registry row (`/pro-core:pro-dev install`): `playwright-automation`, `visual-testing`, `api-testing`, `contract-testing`, `test-reliability`, `test-strategy` and `risk-based-testing` (product and quarter level, not this plugin's per-change skill), `test-planning`, `qa-do`, `qa-start`, `qa-project-context`.
- Proposed row additions at the same pin, not yet applied: `database-testing`, `test-data-management`, `performance-testing`, `chaos-engineering`. They land in a separate registry PR.
- Project dependencies the plan may recommend and the project must adopt: Pact, fast-check, Hypothesis, Stryker, mutmut, PIT, Testcontainers, k6, oasdiff.
- Adjacent plugins: `pro-execution` (test-driven development, systematic debugging with `find-polluter.sh`, which finds the test file that creates an unwanted file and does not bisect order-dependent victims), `pro-quality` (the read-only `test-engineer` reviewer), `pro-ship` (the single-mutant check in `/pro-ship:pr-check`), `pro-database` (migration design).

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
|---|---|---|---|---|
| Risk-based plan for one change | verification-strategy `SKILL.md` | native | verification-strategy-cheapest-level | fixture: yes. live: not yet |
| Level choice, cheapest sufficient | verification-strategy `SKILL.md` level table | native | verification-strategy-cheapest-level, verification-strategy-clean-control | fixture: yes. live: not yet |
| Knowing when testing is enough | verification-strategy `SKILL.md` hard rules | native | verification-strategy-clean-control | live: not yet |
| Does the existing suite see the defect | verification-strategy procedure step 5, `worked-test-plan.md` | native | `tests/unit/testing-fixture.test.mjs` | fixture: yes. live: not yet |
| Retry that creates a duplicate | `concurrency-and-races.md` idempotency checklist | native | fixture test 1, same unit test | fixture: yes. live: not yet |
| Race on a shared counter | `concurrency-and-races.md` | native | fixture tests 2 and 3 | fixture: yes. live: not yet |
| Consumer-driven contract and rename | `contracts.md` | native for the pattern | fixture tests 4 and 5 | fixture: yes. live: not yet |
| Pact broker and can-i-deploy | bridged `contract-testing` | optional | none here | not yet |
| Schema diff of an OpenAPI description | `contracts.md` names oasdiff | optional, project dependency | none | not yet |
| Database isolation and deterministic data | `integration-and-database.md` | native guidance | none | not yet |
| Real-engine tests, containers | `integration-and-database.md` | optional, project dependency | none | not yet |
| Bridged database and data tests | upstream `database-testing`, `test-data-management` | optional once the row is widened | none | not yet |
| Property-based tests | `property-and-mutation.md` | native pattern, library optional | fixture test 3 | fixture: yes. live: not yet |
| Mutation testing | `property-and-mutation.md` | unavailable as a score until a tool is adopted. Hand mutation is native | fixture shows a surviving mutant | fixture: yes. live: not yet |
| Flaky test diagnosis, no retries | `flaky-diagnosis.md` | native | verification-strategy-fires-flaky-root-cause | live: not yet |
| Bisect to a polluting test | `flaky-diagnosis.md` (manual halving for order-dependent victims; pro-execution `find-polluter.sh` only finds which file creates an unwanted file) | native guidance | none | not yet |
| Performance baselines | `performance-and-resilience.md` | native method. Load tests optional | none | not yet |
| Resilience tests with boundary fakes | `performance-and-resilience.md` | native | fixture transport that loses a response | fixture: yes. live: not yet |
| Chaos experiments on running systems | bridged `chaos-engineering` | optional once the row is widened. Unavailable without an environment | none | not yet |
| Vitest unit and component tests | `vitest` | native | routing cases only | not yet |
| Interactive browser checks | `agent-browser` | native | routing cases only | not yet |
| Storybook interaction tests | `storybook-interactions` | native | none | not yet |
| Whole-project QA setup, Playwright suite, visual regression | `qa-suite` bridge | optional | routing cases only | not yet |
| Security testing | pro-security | out of scope | none | not yet |
| Release readiness | pro-ship | out of scope | none | not yet |
| Accessibility testing | pro-design | out of scope | none | not yet |

## Known limits

- The fixture is a Node, in-memory model. It shows the pattern and proves the tests catch the defect. It does not show the behavior of a real database, broker or network.
- The idempotency fix has a known gap: two requests with the same key in flight at once. It is listed as residual risk in the worked plan and is not tested.
- No skill here runs a mutation tool, a load test or a chaos experiment. They are named as optional or unavailable.
- Shuffle and seed flags for Vitest, Jest and pytest are named from memory of their documentation and need checking against the project's version.
- The per-change `verification-strategy` shares a name with the bridged upstream skill. The plugin namespace tells them apart and the descriptions say which plans what.

## Ranked gaps

1. Live-run evidence: the three eval cases have not been run with a model. Needs the maintainer to approve a paid run.
2. A real-engine fixture: the same three risks with SQLite or a container, to show the conditional update and the unique constraint.
3. Widen the `qa-skills` row to carry `database-testing`, `test-data-management`, `performance-testing` and `chaos-engineering` (proposal drafted, owned by pro-core).
4. A bisect script for test order in the plugin, so the polluter search is one command.
5. Evals for contracts, performance baselines and the property loop.
6. A Python and a Java fixture, so the plan is not read as Node-only.
