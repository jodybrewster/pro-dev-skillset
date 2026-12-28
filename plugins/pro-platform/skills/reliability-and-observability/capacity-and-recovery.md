# Capacity and recovery

## Capacity planning

Start from measured evidence.
Label every other number as an assumption.

1. Name the resource that saturates first: CPU, memory, connections, disk, a rate limit, a queue consumer.
   Use load test results or production metrics the person supplies.
2. Record the current peak and the date range it was measured over.
3. Record the growth driver: users, tenants, requests, data volume.
   Take the growth rate from the person or a business plan, not from this skill.
4. Project the date the first resource saturates under two or three stated scenarios.
   Label each scenario an estimate.
5. Add headroom for failure.
   A service that needs every replica to carry peak load has no room for a node loss or a deploy.
6. Decide the response: scale out, scale up, shed load, queue or accept the risk.
7. Set a review date and the metric that triggers an early review.

Template for the table:

| Resource | Measured peak (source, dates) | Assumed growth (who said) | Saturation point (measured or estimate) | Response |
|---|---|---|---|---|

Rules:

- No traffic forecast without a named source.
- A load test that did not reach the limit tells you only that the limit is above the tested load.
- Autoscaling is a capacity response, not a plan.
  Check the scaling lag, the maximum replica count and what downstream services do when the scaled tier calls them harder.
- Cost implications go to [cost levers](../finops/cost-levers.md) and are never stated as prices here.

## Recovery at platform level

This covers the platform: cluster, networking, config, secrets, pipelines and the way workloads are rebuilt.
Database engine specifics such as point-in-time restore settings belong to `database-operations` in `pro-database`.

Questions to put to the person:

- How long can the service be down? (RTO: UNSET until given.)
- How much recent data can be lost? (RPO: UNSET until given.)
- Who decides to invoke recovery?
- Which dependencies must be restored first?

Then check what exists:

- Everything needed to rebuild is in code and in a store the team can reach when the primary is gone: IaC, manifests, pipelines, image registry, secret store, DNS and certificates.
- Backups are stored away from the failure domain they protect against and access to them is separate from day-to-day credentials.
- The recovery order is written: network, identity, secrets, data, workloads, traffic.
- Anything only one person knows is a risk and gets written down.

## Drills

A drill proves the plan.

1. Choose a scenario: lose a cluster, lose a zone, corrupt a table, lose a secret store, lose a pipeline account.
2. Write the success test first: the journey from the SLO works and the data is the expected age.
3. Run the restore into a separate place so it does not overwrite production.
4. Time each step.
   Record the measured time against the RTO and the measured data age against the RPO.
5. Verify the content: row counts, a known record, an application smoke test.
6. Record what the runbook missed and fix it.
7. Repeat on a schedule the team chooses and after any major platform change.

A restore that was never attempted is untested.
A restore that succeeded without a data check is half tested.
State which one the evidence supports.

## Failure of the recovery path itself

- Backups encrypted with a key that lives only in the system being recovered.
- Pipelines that deploy through the same account that was lost.
- DNS or certificate changes that wait on someone on leave.
- Runbooks stored in the system that is down.
Ask where each recovery input lives and who can reach it with the primary gone.

## Output

A capacity table with labelled assumptions, a recovery order, drill plans with success tests and a list of unknowns.
Hand the incident record from a real recovery to `/pro-ai-sdlc:incident` (or `/pro-ai-sdlc-egm:incident`) when one of those is installed.
