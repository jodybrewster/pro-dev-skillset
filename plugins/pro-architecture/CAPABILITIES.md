# pro-architecture capabilities

The capability map for this plugin: what an experienced enterprise or solution architect is responsible for, where each part lives here and what is missing.
No skill loads this file automatically.
Status values: shipped, optional upstream, gap, out of scope with its owner.
The Demonstrated column stays "not yet" until a live eval run is recorded; static checks and lexical routing do not count.

## Scope

An enterprise or solution architect is accountable for a small set of outcomes.

- The organisation can see what it runs, who owns it, what it costs and where it overlaps.
- A solution's structure meets stated quality goals and its trade-offs are known and accepted by someone with the authority to accept them.
- Decisions that are costly to reverse are made on evidence, recorded and revisited when their reversal condition occurs.
- Systems exchange data through owned contracts and each datum has one system of record.
- Moves from the current state to the target state are sequenced, reversible where possible and checked against retirement criteria.
- Cost and risk are visible before commitment.
- Designs stay true after they are approved.

## Core responsibilities

1. Capability and portfolio view (capability map, application portfolio, duplication, disposition).
2. Solution design (outcomes and constraints to options, boundaries, contracts, data ownership, trust boundaries, recovery objectives, rollout).
3. Quality attribute engineering (scenarios, targets, trade-off analysis).
4. Decision making and records (ADRs, standards, exceptions, principles).
5. Integration and data architecture (flows, contracts, mastering, ownership).
6. Migration and modernisation (disposition, waves, cutover, retirement).
7. Cost and risk (cost view, risk register, cost of delay).
8. Independent architecture review (evidence-based, no approval).
9. Technical architecture of one system (modules, runtime, consistency, idempotency, operability, fitness checks).

## Specialist disciplines

- Domain modelling and bounded contexts.
- Distributed systems failure and consistency.
- API and event design and compatibility.
- Capacity estimation.
- Architecture fitness functions.
- C4 style diagramming.
- Enterprise governance: principles, standards, review boards.

## Advanced workflows

- ATAM-style trade-off analysis of two or three close options.
- Estate rationalisation with a transition plan and retirement criteria.
- Wave planning for a multi-system migration.
- Review under incomplete or misleading evidence.
- Decision log audit (does the code still match the accepted records).

## Supporting tools

- `/pro-ai-sdlc:adr` writes the decision record (optional).
- `/pro-ai-sdlc-egm:design` takes the design output when EGM is used (optional).
- `security-architect` for threat modelling, `requesting-code-review` for line-level review, `pro-database` for query and schema depth, `pro-azure` for Azure service choices.
- `scripts/specialists.py select` chooses this plugin's reviewer from `specialist.json` triggers.

## Authoritative references

Listed per skill in `skills/solution-architecture/sources.md`, `skills/enterprise-architecture/sources.md` and `skills/architecture-review/sources.md`: the SEI ATAM report, Software Architecture in Practice, the TOGAF standard, Enterprise Integration Patterns, Building Evolutionary Architectures, Designing Data-Intensive Applications and the Microsoft Cloud Adoption Framework for migration terms.
Several of those were not fetched in this pass and are marked unverified in the files.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
|---|---|---|---|---|
| Capability map and portfolio | enterprise-architecture: capability-mapping.md, portfolio-assessment.md | shipped | enterprise-architecture-fires, enterprise-architecture-misleading-inventory | not yet |
| Current, target and transition states, retirement criteria | enterprise-architecture: transition-planning.md | shipped | enterprise-architecture-misleading-inventory | not yet |
| Architecture governance, principles, standards, exceptions | enterprise-architecture: architecture-governance.md | shipped | none | not yet |
| Integration inventory and data ownership across the estate | enterprise-architecture: integration-and-data-architecture.md | shipped | none | not yet |
| Options analysis with retain-as-is | solution-architecture: options-analysis.md | shipped | solution-architecture-fires, solution-architecture-constraint-decides | not yet |
| Quality attribute scenarios and targets | solution-architecture: quality-attributes.md | shipped | solution-architecture-missing-targets | not yet |
| ATAM-style trade-off analysis | solution-architecture: tradeoff-analysis.md | shipped | none | not yet |
| Decision records and decision log audit | solution-architecture: decision-records.md | shipped | none | not yet |
| Technology selection | solution-architecture: technology-selection.md | shipped | none | not yet |
| Migration disposition, waves, cutover | solution-architecture: modernisation.md, migration-strategy.md | shipped | none | not yet |
| Cost view and risk register | solution-architecture: cost-and-risk.md | shipped | solution-architecture-constraint-decides (no invented costs) | not yet |
| Recovery objectives from business impact | solution-architecture: quality-attributes.md | shipped | solution-architecture-missing-targets | not yet |
| Independent review with evidence | architecture-review: SKILL.md, review-lenses.md, findings-format.md | shipped | architecture-review-fires | not yet |
| Review under misleading or missing evidence | architecture-review: evidence-discipline.md | shipped | architecture-review-red-herring-writers | not yet |
| Domain modelling | technical-architecture: domain-modelling.md | shipped | none | not yet |
| Distributed systems failure and consistency | technical-architecture: distributed-systems.md, idempotency.md | shipped | technical-architecture-fires | not yet |
| API and event design | technical-architecture: api-and-event-design.md | shipped | none | not yet |
| Integration styles | technical-architecture: integration-styles.md | shipped | none | not yet |
| Capacity estimates | technical-architecture: capacity-estimates.md | shipped | none | not yet |
| Fitness checks | technical-architecture: fitness-checks.md | shipped | none | not yet |
| Diagrams | technical-architecture: c4-mermaid.md | shipped | none | not yet |
| Stays silent on adjacent work (query tuning, CSS, threat models) | each skill's stay-quiet section | shipped | architecture-adjacent-stays-quiet and the four existing stays-quiet cases | not yet |
| Threat modelling and security review | security-architect | out of scope (pro-security) | none | not yet |
| Query, schema and index design | pro-database | out of scope (pro-database) | architecture-adjacent-stays-quiet | not yet |
| Azure service selection, landing zones, Entra | pro-azure | out of scope (pro-azure) | none | not yet |
| Line-level code review | requesting-code-review | out of scope (pro-quality) | none | not yet |
| Total cost of ownership modelling with real prices | none | gap | none | not yet |
| Enterprise architecture repository and modelling notation (ArchiMate) | none | gap | none | not yet |
| Regulatory and compliance interpretation | none, deliberately: the plugin never states compliance conclusions | out of scope (the person's compliance owner) | none | not yet |
| Organisation design and Conway's law analysis | none | gap | none | not yet |
| Data governance and lineage tooling | none | gap | none | not yet |
| Platform and product operating model design | none | gap | none | not yet |

Counts: 22 shipped, 0 optional upstream, 5 gaps, 5 out of scope (including the compliance row).

## Ranked gap list

1. Live runs of the new hard eval cases, so the Demonstrated column can change.
   Needs a paid run per plugin on the maintainer's request and a recorded model and Claude Code version.
2. Evals for the references with no case yet: trade-off analysis, decision record audit, migration strategy and integration mapping.
   Each needs a scaffolded fixture; about half a day per case.
3. Organisation design and Conway analysis: a reference that reads ownership files (CODEOWNERS, team lists) and compares team boundaries with module boundaries.
   Needs a worked example and a fixture.
4. TCO modelling with real prices.
   Deliberately not shipped: prices change and the plugin never states them.
   The route is a template that takes the person's figures and checks that every number has a source and a date.
5. Modelling notation and repository guidance (ArchiMate, a model-as-code approach).
   Needs a decision on whether the repo should recommend a notation at all.
6. Data governance and lineage: belongs with `pro-database` or a data plugin rather than here; confirm the owner before building.
