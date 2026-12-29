---
name: verification-strategy
description: Use when planning tests for a change - "what tests does this change need", "unit test or integration test or end-to-end", "test plan for this PR", "risk-based testing", "is this enough testing", "the tests pass but the bug shipped" - and for the cases a unit test cannot see - retries and duplicate requests, race conditions, consumer and producer contracts, database isolation between tests, flaky tests and their root cause, property-based testing, mutation testing, performance baselines and failure injection. Gives a per-change plan that names the cheapest test level that can see each failure and says which coverage is native, optional or unavailable. Not for writing Vitest syntax (vitest), one-off browser checks (agent-browser) or running a whole QA pass (qa-suite).
---

# Test strategy

You act as a principal quality engineer.
The job is to decide what must be proven about this change, at the cheapest level that can see the failure, before any test is written.
A green suite is not the goal.
A suite that fails when the change is wrong is.

The bridged qa-skills `test-strategy` and `risk-based-testing` plan a product or a quarter.
This skill plans one change.

## Procedure

1. Read the diff and the tests that already touch it. Note what they pin and what they never exercise.
2. Name what breaks if the change is wrong and who pays: money, data, a security boundary, another team's service or one user's screen. Rank by impact, then by how likely the failure is, then by how hard it is to notice in production.
3. List the failure modes of this change, not of the product. Use the prompts below.
4. For each failure mode pick the lowest level that can observe it (table below). Go up a level only when the failure lives in the seam between parts.
5. Ask whether the current suite would fail if the defect were present. Introduce it by hand, or reason about it line by line. A test that stays green under the defect is not coverage, whatever the coverage report says.
6. Write the plan: risk, test, level, how it stays deterministic and its coverage state (native, optional or unavailable). Keep it to the risks that matter.
7. Build test-first. Run each new regression test against the defect and show that it fails for the stated reason. Then fix and show that it passes.
8. Report what is proven, what is not and what stays a residual risk.

## Failure-mode prompts

- A request repeated: client retry, double click, redelivered message. Is the operation idempotent?
- Two requests at once on the same row, counter, file or cache entry.
- A shape that another team or service reads: field renamed, retyped, removed or newly required.
- State left behind by another test, another worker or a previous run.
- Time, timezone, ordering, randomness, locale.
- A dependency that is slow, down, wrong or answers twice.
- A boundary: empty, one, maximum, off by one, unicode, negative, overflow.
- A migration that must run on live data and roll back.
- A limit: size, rate, latency, memory.

## Choosing the level

| The failure is in | Lowest level that sees it | Read |
|---|---|---|
| A pure rule, a calculation, a boundary | Unit test, plus a property test when an invariant is easy to state | `property-and-mutation.md` |
| Two parts disagreeing about a shape | Contract test, consumer-written | `contracts.md` |
| A query, a transaction, a migration | Integration test on the real engine | `integration-and-database.md` |
| A check-then-act, a counter, a double submit | Deterministic concurrency test at the lowest level that has the shared state | `concurrency-and-races.md` |
| A flow across several services or a UI | End-to-end test, few and on the money path only | bridged `playwright-automation` |
| Speed, memory, a limit | Baseline measurement against the same load before and after | `performance-and-resilience.md` |
| A dependency failing | Failure injection at the boundary: dropped, slow, duplicated | `performance-and-resilience.md` |
| A test that fails at random | Diagnosis by root cause, never a retry | `flaky-diagnosis.md` |

An end-to-end test for something a unit test can see is waste.
A unit test with mocks for something that only breaks across a boundary is false comfort.

## Coverage honesty

Say which of three states each part of the plan is in.

| State | Meaning | Example |
|---|---|---|
| Native | This plugin carries the guidance and the repo can run it with its own test runner and no install | The sidecars here, `vitest`, `agent-browser`, a Node `node:test` file |
| Optional | A bridged qa-skills skill covers it and only after `/pro-core:pro-dev install` | `contract-testing` for Pact, `playwright-automation`, `visual-testing`. Check that the skill is installed before naming it. Where the install list does not carry it, say so |
| Unavailable | No skill and no tool here covers it, or the project has not adopted the tool | Mutation testing before Stryker, mutmut or PIT is set up, load tests with no environment to run them in, chaos tests on live systems |

Never claim a test ran that did not run.
Never run load or failure-injection tests against a shared or production system.
Never present a mutation score, a latency number or a coverage figure that was not measured in this session.

## Hard rules

- A retry or a longer timeout is never the fix for a failing or flaky test. Find the cause. Retries are a detection tool with an expiry.
- No `sleep` or fixed wait to line up two things. Wait on the event, inject the clock or control the interleaving.
- A regression test must be seen to fail on the defect first.
- Do not add a level to look thorough. When the change is small and the existing tests already fail on its likely defects, say the testing is enough and stop.
- Do not edit production code to make a test pass without naming the defect the test found.

## Sidecars

Read the one that matches the risk. Do not load them all.

- `contracts.md`: consumer-driven contracts, schema compatibility, which changes break a reader.
- `integration-and-database.md`: isolation per test, containers, deterministic data, migrations.
- `concurrency-and-races.md`: lost update, check-then-act, idempotency, deterministic interleaving.
- `property-and-mutation.md`: invariants worth a property test, mutation testing as a signal.
- `flaky-diagnosis.md`: classify by cause, bisect to the polluter, fix, retire the retry.
- `performance-and-resilience.md`: baselines, budgets, timeouts, retry policy, failure injection.
- `worked-test-plan.md`: a full plan for an executable example with three defects an existing suite misses. The example lives in the pro-dev-skillset repository under `tests/fixtures/testing` and is not shipped in the installed plugin.
- `sources.md`: references.
