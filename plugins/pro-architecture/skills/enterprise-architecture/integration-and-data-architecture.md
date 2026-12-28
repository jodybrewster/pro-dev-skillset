# Integration and data architecture at estate level

This reference covers how systems across business units exchange data and who owns it.
Module-level API and event design is in `technical-architecture` ([api-and-event-design.md](../technical-architecture/api-and-event-design.md), [integration-styles.md](../technical-architecture/integration-styles.md)).
Start here when the question is about many systems and many owners.

## Map before judging

Build an integration inventory from files: interface definitions, queue and topic names, file drops, scheduled jobs, database links and reports that read another system's tables.
One row per flow:

| Flow | Producer | Consumer | Style (API, event, file, database link) | Data | Frequency | Owner of the contract | Evidence |
|---|---|---|---|---|---|---|---|

Mark a flow found only in one side's code as half-evidenced and say who can confirm the other end.
Shared database access and spreadsheet hand-offs are integrations; list them.

## Data ownership

- Each entity has one system of record per business meaning.
  "Customer" in billing and "customer" in marketing may be different entities; say so in the matrix instead of forcing a merge.
- Copies are allowed and each names its source, its refresh mechanism and its staleness tolerance.
- Reference and master data: decide whether the estate needs a master (one place that creates and corrects the entity), a registry (an index of keys across systems) or neither.
  - Master: needed when several systems create the same entity and conflicts cost money.
  - Registry or cross-reference: enough when systems keep their own records and the need is to link them.
  - Neither: when the duplication is read-only reporting.
- Name the steward for each master or registry as a role.
  A master with no steward decays.

## Choosing the integration style across the estate

| Situation | Lean toward | Watch for |
|---|---|---|
| Consumer needs the answer now and the producer can serve it | API with a stated timeout, retry rule and rate limit | Chains of synchronous calls multiplying latency and failure |
| Many consumers react to a business fact | Events with a stated schema and owner | Consumers that depend on field order or on ordering the broker does not give |
| Bulk data moves on a schedule to analytics | File or change-data-capture feed into a store | Capturing internal table shape as a public contract |
| Legacy system with no interface | An anti-corruption layer owned by the consumer | Letting the legacy model leak into the new system |
| Partner or regulator exchange | A versioned contract with a conformance test | Informal changes by either side |

A central integration platform (a gateway, a bus, an iPaaS) is a decision with costs: a team that owns it, a capacity limit and a single point of failure.
Choose one when many flows share the same needs (authentication, transformation, monitoring), not to make an inventory look tidy.
When the platform exists, check who owns its flows and whether business logic has accumulated in it.

## Data contracts

For each flow that crosses a team boundary the contract states: schema and its version policy, semantics of each field that is not obvious, delivery guarantee, freshness, retention and the person or role who is told before a breaking change.
A contract that exists only in the producer's code is a risk, not a contract.

## Findings worth raising

- Two systems write the same entity with no rule for conflicts.
- A consumer reads another system's tables directly.
- A flow with no owner or no monitoring (a nightly job that fails silently).
- A canonical model that every system must translate into, owned by no one.
- An event with several consumers and no schema owner.
- Personal or regulated data copied into a system outside its stated classification.
  Raise the copy; do not state a compliance conclusion.

## Output

An integration inventory, a data ownership table, the contract gaps ranked by blast radius and the decisions needed (master or registry, platform or point to point), each with the evidence and the owner who must decide.
