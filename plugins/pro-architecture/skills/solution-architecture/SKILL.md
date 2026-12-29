---
name: solution-architecture
description: Use to design one solution from business outcomes and constraints - "solution design", "design options", "system boundaries", "integration contract", "data ownership", "RTO RPO", "recovery objectives", "quality targets", "compare build vs buy vs keep the existing system", "rollout plan", "operating cost" - producing options, a recommendation, boundaries, contracts, trust boundaries and decision records. Always includes the retain-as-is option. Not for a CSS or small bug fix, ordinary code review, estate-wide portfolio or capability maps (enterprise-architecture), module, API or concurrency design (technical-architecture), security threat modelling (security-architect) or reviewing an existing proposal (architecture-review).
---

# Solution architecture

## Overview

Solution architecture turns an outcome and its constraints into a design a team can build and operate.
It compares credible options, picks one with stated reasons and fixes the decisions that are expensive to reverse: boundaries, contracts, data ownership, trust boundaries, recovery objectives and rollout.
Every claim traces to a file path, a document the person named or a stated assumption.

## When to use

- A business outcome needs a system or a change across several components.
- The person asks for design options, a build-or-buy comparison or system boundaries.
- Recovery objectives, quality targets, running cost or a rollout plan must be set.
- A decision is about to be made that will be costly to undo.

## When to stay quiet

A small bug fix, a CSS change or a change inside one module needs none of this.
Say so in one line and stop.
Module, API and concurrency design is `technical-architecture`.
Estate-wide portfolio work is `enterprise-architecture`.
Challenging a finished proposal is `architecture-review`.
Threat modelling is `security-architect`.

## Evidence collection

1. Restate the outcome in one sentence and list the constraints the person gave: deadline, budget, team, compliance, existing systems.
2. Read the existing system: README, deployment files, schemas, ADRs and the integration points it exposes.
   Read only what the person points at or what the repo clearly owns.
3. Ask at most four questions, only for things files cannot answer: the outcome measure, the hard constraints, who operates it and what failure costs the business.
4. Collect quality targets as scenarios ([quality-attributes.md](quality-attributes.md)).
   A target the person has not given is UNSET.
   Never invent an SLA, an RTO, an RPO, a price or a compliance conclusion.
5. Put every assumption in a dated list with who can confirm it.

## Procedure

1. List the options, including retaining the existing system as-is then compare them against weighted criteria tied to the stated constraints ([options-analysis.md](options-analysis.md)).
2. For build, buy or reuse choices, apply [technology-selection.md](technology-selection.md).
3. For the chosen option fix: system boundaries, integration contracts, data ownership (one system of record per entity), trust boundaries and failure behaviour.
4. State quality targets, recovery objectives and operating cost with their assumptions.
5. Plan the rollout and rollback; for replacing something that runs today use [modernisation.md](modernisation.md) and for choosing a disposition per system and ordering waves use [migration-strategy.md](migration-strategy.md).
6. Record the decisions that are costly to reverse as ADRs ([decision-records.md](decision-records.md)).

When two options are close or a stakeholder will challenge the choice, run [tradeoff-analysis.md](tradeoff-analysis.md).
For the cost and risk view of the recommendation use [cost-and-risk.md](cost-and-risk.md).
Sources are in [sources.md](sources.md).

## Decision criteria

- Reversibility first: prefer the option that can be undone or staged when two options are otherwise close.
- Weight criteria from stated constraints only; say which constraint justifies each weight.
- The retain-as-is option stays in the table with its real cost, including the cost of the problem it leaves.
- Prefer one system of record per entity and explicit contracts over shared databases.
- A design that cannot say how it fails is not finished.

## Worked example

Fictional company Quillmark runs a multi-tenant order service and needs a resilient order workflow across orders, payments, inventory and notifications.
Constraints given: peak 40 orders a second per the load dashboard the person supplied, one platform team, no downtime budget stated.
RTO and RPO are UNSET, so the design asks the product owner and shows two tiers rather than choosing one.

Options: (A) keep the current synchronous monolith call chain, (B) orchestrated workflow with a durable order state machine and an outbox, (C) event choreography across services.
A fails the stated peak-time payment timeouts seen in the incident notes the person supplied.
C is the hardest to reason about for a single platform team.
B is recommended: Orders owns order state, Payments owns authorisation records, Inventory owns stock reservations, Notifications is a consumer only.
Contracts: idempotency key per order on every command, reservation expires after a stated hold time (UNSET until agreed).
Trust boundary: tenant ID is taken from the verified token and never from the payload; hand deeper analysis to `security-architect`.
Rollout: shadow the new workflow beside the old path, then move tenants in batches, smallest first, with a switch back per tenant.

## Failure modes to avoid

- Comparing options without the retain-as-is baseline.
- Inventing RTO, RPO, SLA or cost numbers to fill a template.
- Choosing a technology before the criteria are written.
- Two systems that both own the same entity.
- Boundaries drawn by team org chart instead of by data and change.
- A rollout plan with no rollback.
- Designing every layer when the task needed a decision.

## Output

Generate only the artifacts the task needs: options table and recommendation, boundary and contract summary, quality scenarios, cost and recovery section, rollout plan.
Record each costly decision with `/pro-ai-sdlc:adr` (the repo ADR template) and see `documentation-and-adrs` for what is worth recording.
When the person uses EGM, shape the result as the technical plan and alternatives sections of the feature file under `docs/designs/` through `/pro-ai-sdlc-egm:design`.
Draw a diagram only when it clarifies a boundary or flow; the C4 guidance in `technical-architecture` applies.
Send the finished design to `architecture-review` for an independent challenge.

## Verification

- Each option has a row with criteria scored and the reason.
- The retain-as-is option is present.
- Each number is cited to a file or marked as an assumption; every unset target says UNSET.
- Each entity has exactly one system of record.
- Each decision in the ADR list can be traced to a constraint the person stated.
- The rollout names a rollback and who triggers it.
