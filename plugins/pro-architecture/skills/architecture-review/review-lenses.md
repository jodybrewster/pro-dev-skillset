# Review lenses

Walk the lenses in order.
For each, ask the questions and look for the evidence listed.
A lens with nothing to report is skipped silently.
Raise a finding only with a failure scenario.

## 1. Boundaries and coupling

Questions:

- Does each module have one reason to change?
- Do dependencies point toward the domain?
- Can one module be changed or deployed without touching another?

Evidence to look for: import graphs, cycles, a shared module that holds feature logic, a shared database between services, types leaking across a boundary, a change in the diff that touches two contexts.

## 2. Data ownership

Questions:

- Who is the single writer of each datum?
- Do two services write the same table?
- Is there a source of truth for each copy?

Evidence: migrations, ORM models in several services, duplicated tables, cron jobs that patch another team's rows, caches with no invalidation owner.

## 3. Failure and recovery

Questions:

- What happens on timeout, duplicate delivery, partial failure and restart in the middle of a step?
- Does every remote call have a timeout, a retry rule and an idempotency story?
- What stops one slow dependency from taking the rest down?

Evidence: retry loops, missing keys, calls with no timeout, unbounded queues, no dead-letter path, catch blocks that swallow errors, a fallback that hides an invariant.
The retry-over-a-non-idempotent-call pattern is the most common Blocker here.

## 4. Consistency

Questions:

- Which writes must commit together and which may lag?
- Is a message published in the same transaction as the state change, or can one be lost?
- What reconciles drift?

Evidence: a write followed by a publish with no outbox, a saga with no compensation, read-after-write assumptions across replicas, counters updated without versioning.

## 5. Scalability

Questions:

- What is the first component to saturate and what happens then?
- Does any path grow with total data instead of the request?
- Is anything unbounded?

Evidence: N+1 access, scans, offset pagination on large tables, unbounded fan-out, a single hot key, a lock held across a remote call.
Use [capacity estimates](../technical-architecture/capacity-estimates.md) only with stated assumptions.
Without data, list scale as an unknown, not a finding.

## 6. Operability

Questions:

- Can an on-call person tell what broke from the logs, metrics and traces?
- Is there a correlation id across every hop, including the queue?
- Are queue depth and age alerted on?

Evidence: unstructured logs, no id propagation, missing metrics on dependencies, no runbook for a stuck state, config read at call time with no validation at start.

## 7. Evolvability

Questions:

- Can this change be released, rolled back and migrated in steps?
- Are public contracts versioned and compatible?
- Can a consumer upgrade independently?

Evidence: a migration that drops or renames in one release, a required field added to an event, no flag for a risky path, a rollback that loses data, an enum change consumers cannot tolerate.

## 8. Cost

Questions:

- Does the design create a cost that grows faster than value, such as per-request calls to a paid dependency or storage with no retention?
- Is complexity justified by a stated pressure?

Evidence: fan-out of paid calls, no retention rule, an extra service with no owner, a pattern (event sourcing, saga, CQRS) used with no stated need.
Never state a price.
Describe the growth shape and ask for the real figure as an unknown.

## Not covered here

- Injection, authentication, secrets, trust boundaries: security-architect.
- Naming, test adequacy, style, local bugs: requesting-code-review.
