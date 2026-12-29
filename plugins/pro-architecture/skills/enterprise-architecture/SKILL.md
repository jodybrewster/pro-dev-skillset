---
name: enterprise-architecture
description: Use for estate-level architecture across many systems and teams - "capability map", "application portfolio", "rationalise duplicate systems", "which systems overlap", "current state and target state architecture", "transition roadmap", "retire legacy platforms", "who owns this system", "standards and exceptions" - mapping business capabilities to systems, owners, data and cost, then sequencing the move from current to target. Works across several named repositories and in a brownfield estate nobody fully understands. Not for a CSS or small bug fix, ordinary code review, designing one system (solution-architecture), module or API design (technical-architecture), security threat modelling (security-architect) or challenging an existing proposal (architecture-review).
---

# Enterprise architecture

## Overview

Enterprise architecture answers one question: across everything the organisation runs, what exists, who owns it, what does it cost and where should it go next.
The unit of work is the business capability, not the repository.
Every statement in the output traces to a file path, a document the person named or a stated assumption.

## When to use

- The person asks for a capability map, an application portfolio or a view of overlapping systems.
- Several systems do the same job and someone must decide which survives (for example three business units each running a customer system).
- A target state, a transition roadmap or retirement criteria are wanted for a group of systems.
- A new system is proposed and must be placed against the estate: what it reuses, what it duplicates, what standards bind it.

## When to stay quiet

A small bug fix, a CSS change or a single-service refactor needs none of this.
Say so in one line and stop.
Designing one system's options and boundaries is `solution-architecture`.
Module, runtime and API design is `technical-architecture`.
Challenging a finished proposal is `architecture-review`.
Threat modelling is `security-architect`.

## Evidence collection

1. Get the scope in writing: the repositories, folders or documents the person names plus the business units or capabilities in play.
   Never scan beyond that scope.
   If a repository is not named, it is a visibility gap and not a thing to go and find.
2. Ask at most four questions, only for what files cannot answer: who decides, what the driver is (cost, risk, merger, end of support), what is out of bounds and what date matters.
3. Read, per system: README, deployment and infrastructure files, dependency manifests, CODEOWNERS, ADRs and design docs, runbooks, CI config and the data stores it names.
4. Record each fact with its source path.
   Facts that no file supports go in an assumptions list with an owner who can confirm them.
5. Never invent owners, costs, headcount, contracts, compliance conclusions or SLA targets.
   Write UNKNOWN and say who would know.

Method detail is in [capability-mapping.md](capability-mapping.md).
For flows between systems and data ownership use [integration-and-data-architecture.md](integration-and-data-architecture.md).
For principles, standards, exceptions and review boards use [architecture-governance.md](architecture-governance.md).
Sources are in [sources.md](sources.md).

## Procedure

1. Build the capability-to-system matrix ([capability-mapping.md](capability-mapping.md)).
2. Assess the portfolio: duplication, disposition per system and risk signals with evidence ([portfolio-assessment.md](portfolio-assessment.md)).
3. State the current state, the target state and the transition states between them ([transition-planning.md](transition-planning.md)).
4. List the standards that apply, the exceptions that exist and the ones the plan needs.
5. Write the visibility gaps section.
6. Name the decisions that need a record and the open questions that block them.

For a new system, start at step 4 and ask what the matrix says it should reuse before anything is built.

## Decision criteria

- Prefer the survivor that has the best fit for the capability, a named owner, supported runtimes and a data model the others can migrate to.
- Cost and risk count only when sourced.
  An unsourced cost is an assumption with a date.
- A disposition of retire needs retirement criteria that someone can check (see [transition-planning.md](transition-planning.md)).
- Keep an option to do nothing in view and price it, because drift has a cost too.

## Worked example

Fictional group Northwind Holdings has three business units: Harbor Retail, Lumen Energy and Ardent Insurance.
Each runs its own customer system.
The person names three repositories: `harbor-crm`, `lumen-customers` and `ardent-policyholders`.

The matrix shows all three own "customer identity" and "contact preferences".
Only `lumen-customers` has a CODEOWNERS file and a supported runtime.
`harbor-crm` runs on an end-of-life framework (see its `package.json`).
`ardent-policyholders` holds regulated data (its README says so) and no one outside its team can name the retention rules, so that is UNKNOWN pending the data owner.

Dispositions: invest in `lumen-customers` as the candidate survivor, migrate `harbor-crm`, retain `ardent-policyholders` until the retention rules are confirmed.
Transition: a shared customer ID first, read-only sync second, cutover per business unit third.
Retirement criterion for `harbor-crm`: zero writes for 60 days and an export checked by its data owner.
Visibility gaps: no access to Ardent's billing integration repository, no cost data for any system.

## Failure modes to avoid

- Mapping systems instead of capabilities, which hides the overlap.
- Scanning repositories the person never named.
- Presenting guesses about cost or ownership as fact.
- A target state with no transition states, so no one can start.
- Retirement with no criteria, so nothing is ever switched off.
- Rationalising by technology fashion rather than capability fit and risk.
- Producing every artifact when the task needed one.

## Output

Produce only what the task needs, as Markdown in the place the person names or `docs/architecture/`.
Typical artifacts: capability matrix, portfolio table, current/target/transition section, standards and exceptions list, visibility gaps, decision list.
Record each decision with `/pro-ai-sdlc:adr` using the repo ADR template. See `documentation-and-adrs` for what is worth recording.
When the person uses EGM, feed the target and transition sections into the feature design file via `/pro-ai-sdlc-egm:design`.
Use a diagram only when it shows something the table does not; the C4 guidance in `technical-architecture` applies.
Send security questions to `security-architect` and send a finished proposal to `architecture-review`.

## Verification

- Every row in the matrix and the portfolio table has a source path or is marked as an assumption.
- Every UNKNOWN names who could answer it.
- The scope list matches what was actually read.
- The visibility gaps section lists each named but unreadable source and each capability with no evidence.
- Each retire disposition has criteria a person can check without asking the author.
