# Architecture governance and method

Enterprise architecture frameworks such as TOGAF give a vocabulary and a sequence.
This reference maps that vocabulary to the artifacts this plugin produces and sets the parts of governance that matter in practice.
It does not require any framework.

## Mapping the cycle to the plugin

| Stage in the usual cycle | What it asks | Where it lives here |
|---|---|---|
| Vision and principles | What outcome and which constraints | Intent and the first three lines of any output |
| Business architecture | Capabilities, value streams, owners | [capability-mapping.md](capability-mapping.md) |
| Information systems architecture | Applications, data, integration | [portfolio-assessment.md](portfolio-assessment.md), [integration-and-data-architecture.md](integration-and-data-architecture.md) |
| Technology architecture | Platforms and standards | Standards list in the skill procedure |
| Opportunities and solutions | Options and groupings | `solution-architecture` ([options-analysis.md](../solution-architecture/options-analysis.md)) |
| Migration planning | Sequence and transition states | [transition-planning.md](transition-planning.md), [migration-strategy.md](../solution-architecture/migration-strategy.md) |
| Implementation governance | Does the build follow the design | `architecture-review` and fitness checks |
| Change management | When the architecture itself changes | Decision records ([decision-records.md](../solution-architecture/decision-records.md)) |

Run the stages that the question needs.
Most requests need two or three.

## Principles

A useful principle names a choice, a rationale and its consequence.
"Data has one system of record. Rationale: conflicting copies cost reconciliation effort. Consequence: a new system that wants the data reads it through the owner's contract."
Reject principles that no decision could violate.
When principles are provided, cite them by id in findings.
When none exist, propose at most five from the evidence and mark them as proposals the owner must adopt.

## Standards and exceptions

- A standard names the scope it binds, the owner, the review date and how compliance is checked.
- An exception has a reason, an owner, an expiry and a plan or an acceptance.
  Count exceptions per standard.
  A standard with many long-lived exceptions is the wrong standard or an unfunded one.
- Compliance check: prefer something a pipeline can run (an allowed-runtime list, a lint on manifests) over a review meeting.

## Review boards

If the estate has a board that approves designs, evaluate the process by its evidence: time from submission to decision, share of designs returned for the same reasons and whether decisions are recorded where teams can find them.
Recommend a lighter path for low-risk, reversible changes (a checklist, a delegated decision) and keep the board for one-way doors and cross-team contracts.
Never recommend removing a control without naming what replaces it.

## Capability maturity and roadmaps

Maturity scores need a stated scale and a source per score.
A heat map with colours and no evidence is decoration.
A roadmap lists outcomes by period with dependencies and an owner per item, not technologies by quarter.
Mark each roadmap item as committed, planned or aspirational.

## Failure modes

- Producing every artifact of the framework when the question needed one.
- A target state that nobody funded, with no first step owned.
- Governance that reviews every change equally, so reviewers become the delay.
- Principles that restate values.
- A repository of diagrams that no one updates after the design is approved; prefer a few artifacts with a named owner and a review date.
