# Migration and modernisation strategy

[modernisation.md](modernisation.md) covers how to replace one system safely.
This reference covers the layer above: choosing a disposition per system, ordering the moves and deciding when a migration should not happen.

## Disposition per system

Use the common set of dispositions and name the one chosen with its reason.

| Disposition | Meaning | Choose when |
|---|---|---|
| Retain | Leave as is | It meets its targets and the cost of change exceeds the benefit over the planning horizon |
| Rehost | Move unchanged to new infrastructure | The driver is a date (data centre exit, end of support) and the app needs no change to run |
| Replatform | Move with small changes to use managed services | A managed database or runtime removes an operations burden at low change cost |
| Refactor or rearchitect | Change the design | The current design blocks a stated business need (scale, change speed, resilience) |
| Replace | Buy or adopt a product | The capability is not differentiating and a product fits at lower lifetime cost |
| Retire | Switch off | No one needs the capability or another system already provides it ([../enterprise-architecture/transition-planning.md](../enterprise-architecture/transition-planning.md)) |

A second lens, the tolerate, invest, migrate, eliminate view, ranks systems by technical fit and business value.
A system with high business value and low technical fit is a migrate or refactor candidate.
A system with low value and low fit is eliminate.
Write the lens used so the reader can reproduce the ranking.

## Evidence per system before choosing

- Dependencies: inbound callers, outbound calls, shared databases, file drops, batch schedules, licences tied to hardware.
  A dependency list built from the code is a floor; ask the owner for what code cannot show (a spreadsheet fed by a nightly export).
- Data: size, growth, retention duty, who may see it, how it is reconciled.
- Change rate: commits and releases over the last year.
  A system that never changes may be cheaper to rehost than to touch.
- Operations: who is on call, what breaks, what the runbooks say.
- Known end dates: runtime support, licence, hardware lease.
  A date only counts when a document names it.

## Waves

Group systems into waves by dependency and by risk, not by team.

1. Wave 0: foundations (identity, network, observability, pipelines, a landing area for the target) and one small, low-risk, real system as a pilot.
   The pilot exists to find what the plan got wrong.
2. Later waves: move systems together that share a data store or a tight call path, because splitting them creates a temporary cross-environment link with latency and a new failure mode.
3. Leave the entangled core for last or decide not to move it.

Each wave states an entry condition, a success measure, a rollback and an owner and it reserves capacity for the surprises the previous wave surfaced.

## Cutover

- Prefer a reversible cutover: parallel run, shadow traffic or per-tenant switch.
- A big-bang cutover needs a rehearsal with production-size data, a timed rollback and a freeze window the business has agreed.
- Plan for the data delta that arrives during the copy and for the reconciliation that proves the copy ([modernisation.md](modernisation.md)).
- Keep the old system readable for a stated period after cutover, then retire it against checkable criteria.

## When not to migrate

- The only driver is fashion or a vendor pitch.
- The target needs skills the team does not have and no plan to get them.
- The old and new systems cannot run side by side and the business accepts no downtime.
- The migration cost exceeds the run cost of staying over the planning horizon and no date forces the move.
  In that case write the retain decision, its cost and the date that would reopen it.

## Failure modes

- A plan that moves servers and calls it modernisation.
- A wave plan with every system in the first wave.
- Dependencies discovered during cutover.
- No pilot, so the first real system finds the foundation defects.
- A target-state cost that omits the dual-running period.
