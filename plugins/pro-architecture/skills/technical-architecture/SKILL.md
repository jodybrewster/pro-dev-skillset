---
name: technical-architecture
description: Use when designing the internals of one system - module boundaries, dependency direction, runtime topology, API versioning and compatibility, concurrency, retry and timeout policy, circuit breaking, consistency (transactions, outbox, sagas), idempotency, observability, config, migrations, feature flags and rollback. Produces a design with decisions, rejected options and checks that can fail. Not for company-wide strategy or capability maps (enterprise-architecture), not for choosing a solution across several systems (solution-architecture), not for reviewing a finished design (architecture-review) and not for a security threat model (security-architect).
---

# Technical architecture

## Overview

This skill designs the inside of one system at implementation level.
The output is a design a team can build from: boundaries, contracts, failure behaviour and the checks that keep it true.
Every decision names the option rejected and the condition that would reverse it.

## When to use

- A new service, workflow or module needs its internals decided before code.
- A change touches how components call each other, retry, share data or deploy.
- Someone asks how to stop a retry from repeating a side effect.
- A design doc has a boundary or consistency gap to close.

## When to stay quiet

- The change is cosmetic, copy or a style-only edit.
- The question is portfolio-wide or about several systems; hand it to the neighbouring architecture skill.
- The request is to review an existing design.
  Use [architecture-review](../architecture-review/SKILL.md).
- The request is a threat model.
  Use security-architect.

## Evidence collection

Before deciding anything, gather facts from the repository and the brief.
Read the entry points, the module layout, the schema, the queue and topic definitions, the deployment config and the existing tests.
Record each fact with its file and line.
Anything you cannot find goes on an assumptions list with an owner who can confirm it.
Never invent traffic numbers, SLAs, prices or compliance conclusions.
Where a number is needed, follow [capacity-estimates.md](capacity-estimates.md) and label it an assumption.

## Decision criteria

Work through these areas in order and stop at each only as long as the system needs.

| Area | Decide | Depth |
| --- | --- | --- |
| Modules | Boundaries, owner of each datum, dependency direction | [domain-modelling.md](domain-modelling.md) |
| Topology | Processes, queues, stores, what runs where | [c4-mermaid.md](c4-mermaid.md) |
| Integration | Sync or async per edge | [integration-styles.md](integration-styles.md) |
| Contracts | Resource and event shapes, versioning, compatibility | [api-and-event-design.md](api-and-event-design.md) |
| Failure | Timeouts, retries with backoff and jitter, circuit breaker, bulkhead | [distributed-systems.md](distributed-systems.md) |
| Consistency | Transaction scope, outbox, saga, eventual consistency | [distributed-systems.md](distributed-systems.md) |
| Idempotency | Key, dedupe store, consumer behaviour | [idempotency.md](idempotency.md) |
| Operability | Logs, metrics, traces, correlation ids | below |
| Deployability | Config, migrations, flags, rollback | below |
| Guardrails | Checks that fail the build when the design erodes | [fitness-checks.md](fitness-checks.md) |

Rules that hold across areas:

- Dependencies point toward the domain, never away from it.
- Every remote call has a timeout and a retry budget.
- Every retried operation is idempotent or is not retried.
- A write that must reach a broker goes through an outbox in the same transaction as the state change.
- A migration ships in steps that the previous release can still run against (expand, migrate, contract).
- A flag has an owner and a removal date.
- Every request carries a correlation id from the edge to the last log line.

## Example: the order workflow

Goal: a payment retry must never double-charge.

1. The order service creates an order and an `idempotency_key` derived from the order id and the attempt intent, not from a timestamp.
2. It writes the order row and an outbox row in one transaction.
3. A relay publishes the outbox row to the `payment.requested` topic with the key in a header.
4. The payment consumer runs at-least-once, so it inserts the key into a dedupe table with a unique constraint before calling the provider.
5. It passes the same key to the provider, which dedupes on its side.
6. A duplicate delivery hits the unique constraint, reads the stored result and acks without a second call.
7. A timeout from the provider is treated as unknown, so the consumer queries by key before any retry.
8. Retries use exponential backoff with full jitter, a cap and a budget.

Verification: a test sends the same message twice and injects a timeout after the provider accepts.
Both runs must leave one charge.
The full pattern is in [idempotency.md](idempotency.md).

## Operability and deployability

Logs are structured and carry the correlation id, the aggregate id and the outcome.
Metrics cover rate, errors and duration per dependency plus queue depth and age.
Traces propagate context across the queue as well as across HTTP.
Config comes from the environment with validation at start-up and a fail-fast on a missing value.
Rollback is stated for every step: what to revert and what data cannot be reverted.

## Failure modes of this skill

- A diagram with no decisions.
  Each box needs a stated reason and an owner.
- Retries added with no idempotency.
- A shared database used as an integration channel.
- Numbers presented as facts.
- Patterns chosen for fashion (saga, CQRS, event sourcing) with no stated pressure that requires them.
- A design that no check can fail.

## Output

Write the design as a short document with these sections: context and constraints, assumptions, decisions (each with the option rejected and the reversal condition), diagrams, failure behaviour, rollout and rollback, fitness checks and open questions.
Use fictional or repo-sourced names only.

## Verification

- Every claim about the existing system cites file and line.
- Every remote edge states its timeout, retry rule and idempotency.
- Every consistency boundary names its mechanism.
- At least one fitness check is runnable and listed with its command.
- Assumptions and open questions are separate from decisions.
- Offer an independent pass with `/pro-architecture:review` before the design is accepted.
