---
name: architecture-review
description: Use for an independent architecture review - "architecture review", "review this design", "challenge this proposal", "is this architecture sound", "what could go wrong with this design" - of a proposal, design doc, repository or diff. Finds boundary, coupling, data ownership, failure, consistency, scalability, operability and evolvability problems with evidence, impact, severity and a way to verify each fix. Never approves and never edits. Not a security review (security-architect), not line-level code review of a diff (requesting-code-review) and not for designing the system (technical-architecture).
---

# Architecture review

## Overview

This skill gives a design, a repository or a diff an independent challenge at architecture level.
It reports what is wrong, what is unknown and what was not looked at.
It never approves and never edits files during a requested review.
The author decides what to do with the findings.

## When to use

- A proposal or design doc is about to be accepted.
- A diff changes a boundary, a contract, a data owner, a retry or timeout policy, a queue or a migration.
- Someone asks whether an architecture is sound or what they are missing.
- A repository needs a structural check before a larger change.

## When to stay quiet

- A CSS-only, copy-only or style-only diff needs no architecture review.
  Say so in one line and stop.
- A rename, a dependency bump with no behaviour change or a test-only change needs a one-line note at most.
- Security questions go to security-architect.
  This skill does not duplicate them and says so in its report.
- Line-level quality, test adequacy and style go to requesting-code-review.
  This skill does not duplicate that either.

## Procedure

1. Name the target: a proposal path, a repository path or a diff range.
   Record the scope and what is out of scope.
2. Dispatch the `architecture-reviewer` subagent with the target and scope and nothing else.
   In a harness without subagents, run the review yourself in a fresh context following the agent's instructions. Say the pass was not independent.
3. Collect the findings in the format in [findings-format.md](findings-format.md).
4. Check that every finding has evidence you can open.
   Drop or move to unknowns any finding that rests on a guess.
5. Return the report.
   Do not fix anything.
   Offer to hand a finding to the author or to `/pro-architecture:technical` for a redesign.

## Evidence collection

The reviewer reads the target and the code or docs it points to.
For a diff it reads the code around each hunk, the callers and the tests.
For a repository it reads the entry points, module layout, schema, queue definitions, deployment config and any existing architecture docs.
Each finding cites `path:line` or a document section.
What cannot be established from the files goes under unknowns, never under findings.

When evidence is incomplete, when the author names the cause or when a document and the code disagree, follow [evidence-discipline.md](evidence-discipline.md) before writing any finding.
Sources are in [sources.md](sources.md).

## Decision criteria

The reviewer walks the lenses in [review-lenses.md](review-lenses.md): boundaries and coupling, data ownership, failure and recovery, consistency, scalability, operability, evolvability and cost.
Severity:

| Severity | Meaning |
| --- | --- |
| Blocker | A defect that will cause data loss, duplicate side effects, an outage or an unrecoverable state, or a change that cannot be rolled back |
| Major | A defect that will hurt under realistic load, failure or growth, or that makes the next change expensive |
| Minor | A weakness worth fixing that does not threaten correctness |

A finding needs a failure scenario: the input or state that triggers it.
No scenario means it is an unknown or it is dropped.

## Example

Diff: `chargeWithRetry` wraps `provider.charge(order)` in a loop of three tries on any error, with no key.

Finding:

- Evidence: `src/payments/charge.ts:41-58`, the retry loop calls `provider.charge` with no idempotency key.
  A caller at `src/checkout/submit.ts:77` treats a timeout as failure.
- Impact: a timeout after the provider accepts the charge makes the retry charge again.
  The customer pays twice.
- Severity: Blocker.
- Remediation: generate one key per payment intent, persist it before the first attempt, pass it on every attempt and on a timeout query by key before retrying.
- Verify: a test where the fake provider accepts then times out on the first call must end with one charge.
  Run it before and after the fix.

## Failure modes of this skill

- Style or line comments dressed as architecture findings.
- Findings with no evidence or no scenario.
- Approving language such as "looks good" or "LGTM".
- Reviewing what was not given and not saying so.
- Re-doing the security review or the code review.
- Fixing files during the review.
- Padding with minor points to look thorough.
  Zero findings is a valid result.

## Output

Use the exact format in [findings-format.md](findings-format.md): a summary line, a findings table, unknowns and what was not reviewed.
State that security and line-level quality were left to security-architect and requesting-code-review.

## Verification

- Every finding has evidence, impact, severity, remediation and a verification step.
- Unknowns are in their own list.
- The not-reviewed list names every part of the target skipped.
- No file was edited.
- The report contains no approval.
