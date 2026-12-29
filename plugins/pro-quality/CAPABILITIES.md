# pro-quality capability map

Not loaded by any skill automatically.
This file states what a principal engineer reviewing a change is responsible for, where this plugin covers it and what is missing.
"Demonstrated" stays "not yet" until a live eval run is recorded.
Static checks, routing and the keyless fixture tests do not count.

## Scope

A principal reviewer reads a diff for what it can break, not for how it looks.
They ask which rule must always hold, whose data the code touches, what is left behind when step two fails, what runs twice on a retry and what a deploy does while old and new code run side by side.
They check that the tests would notice if the change were wrong and they say so with a line number, a failure scenario and a way to check it.
They also keep quiet when a diff is sound.
The plugin reviews and reports.
It never edits code, never approves and never runs a migration or a deploy.
Security exploitability stays with pro-security, database design with pro-database and service boundaries with pro-architecture.

## Core responsibilities

1. A fresh-context review from a four-field handoff, ranked by severity.
2. Correctness with depth: invariants, tenant isolation, transactions and partial failure, retries and idempotency, resource lifetime, cache boundaries and backward compatibility.
3. Test adequacy: a scenario list and the question of whether a test would pass with the change reverted.
4. Evidence on every finding: `path:line`, impact, confidence, recommended change and a verification step.
5. Settling a conflict between lenses once, by a stated order.
6. Verification before completion claims and a validation handoff for the person.
7. Developer-facing documentation written from the shipped code.

## Advanced workflows

- Dispatch the code-reviewer with the four-field handoff, read `principal-lenses.md` for a diff that touches state or a boundary and report each finding once under its most severe lens.
- Pair the reviewer with the test-engineer on the same range: one asks what is wrong, the other asks what no test would catch.
- Run a specialist next to the reviewer when one is installed (database-reviewer, architecture-reviewer) and leave its ground to it.
- Grade the reviewer against the answer keys in `tests/fixtures/review/`: a planted defect, a clean control and a conflict between lenses.

## Supporting tools

The `code-reviewer`, `test-engineer` and `web-performance-auditor` agents, each with a Codex twin.
Sidecars beside the `requesting-code-review` skill: `handoff.md`, `principal-lenses.md` and `test-scenarios.md`.
The floor guard, the mutation result in the pr-check stamp and the review model record in pro-ship.
No upstream registry rows.

## Authoritative references

Adapted from agent-skills code-review-and-quality and its agents (MIT, see the footer of each agent file).
The lenses follow common practice for transactional systems, idempotent receivers and rolling deploys; no vendor document is quoted.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| Fresh-context review from four fields | `agents/code-reviewer.md`, `skills/requesting-code-review/handoff.md` | shipped | requesting-code-review-fires | partial: dispatch 3 of 3 with the plugin on 2026-10-29 |
| Ranked findings with failure scenario | `agents/code-reviewer.md` Findings | shipped | principal-review-tenant-cache | not yet |
| Invariants | `principal-lenses.md` | shipped | principal-review-lens-conflict | not yet |
| Tenant isolation and cache boundaries | `principal-lenses.md` | shipped | principal-review-tenant-cache | not yet |
| Transactions and partial failure | `principal-lenses.md` | shipped | principal-review-commit-then-write | not yet |
| Retries and idempotency | `principal-lenses.md` | shipped | principal-review-lens-conflict, principal-review-clean-control | not yet |
| Resource lifetime and cancellation | `principal-lenses.md` | shipped | principal-review-clean-control (the control, not a defect) | not yet |
| Backward compatibility | `principal-lenses.md` | shipped | none | not yet |
| Test adequacy beyond the scenario list | `principal-lenses.md`, `agents/code-reviewer.md` lens 2 | shipped | principal-review-commit-then-write | not yet |
| Operations: migration order, flags, observability | `principal-lenses.md` | shipped | none | not yet |
| Evidence on every finding | `principal-lenses.md` Shape of a finding | shipped | the supported-findings graders in each principal-review case | not yet |
| No findings on a clean change | `agents/code-reviewer.md` Findings and Report | shipped | principal-review-clean-control | not yet |
| One scenario list for every test judge | `skills/requesting-code-review/test-scenarios.md` | shipped | `tests/unit/review-fixtures.test.mjs` | n/a |
| Conflict between lenses settled once | `principal-lenses.md` When lenses disagree | shipped | principal-review-lens-conflict | not yet |
| Coverage gaps on a range | `agents/test-engineer.md` | shipped | none | not yet |
| Core Web Vitals audit | `agents/web-performance-auditor.md` | shipped | none | not yet |
| Verification before completion | `skills/verification-before-completion` | shipped | verification-before-completion-fires | partial: 3 of 3 on 2026-10-29 |
| Documentation from shipped code | `agents/technical-writer.md`, `documentation-engineer.md`, `api-documenter.md` | shipped | none | not yet |
| Exploitability, injection, authentication | pro-security | out of scope | none | not yet |
| Schema, index and migration design | pro-database database-reviewer | out of scope | none | not yet |
| Service boundaries and cross-system design | pro-architecture architecture-reviewer | out of scope | none | not yet |
| Reading the sidecar from an agent under Claude Code | inline scenarios and lens questions in the agent; the sidecar is an optional extension through `${CLAUDE_PLUGIN_ROOT}`, whose expansion in an agent body is unverified, with a Glob fallback | unverified | none | not yet |
| Reading the sidecar from an agent under Codex | Codex uses the inline text; the Glob fallback finds the sidecar only inside this repo | gap | none | not yet |

Counts: 18 shipped, 3 out of scope, 1 unverified, 1 gap, 0 optional upstream.

## Ranked gaps

1. Live-run evidence: no principal-review case has a recorded live run, so every "demonstrated" cell for the new lenses is "not yet".
   Closing it needs the maintainer to approve a paid run of `claude plugin eval plugins/pro-quality --case 'principal-review-*'`.
2. Sidecar loading: confirm that Claude Code expands `${CLAUDE_PLUGIN_ROOT}` in an agent file and decide how a Codex install, which copies only the `.toml`, gets the two sidecars.
3. Fixtures for backward compatibility, resource lifetime and operations: each needs a planted defect and a case.
4. A routing case for `test-engineer` and `web-performance-auditor`, both at zero in `tests/cases/routing.jsonl`.
5. The scenario list is also copied in the pro-ai-sdlc and pro-ai-sdlc-egm verifier agents, which cannot read this plugin's sidecar.
