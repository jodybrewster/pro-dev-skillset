---
name: finops
description: Use to make cloud and platform cost visible and to weigh trade-offs without inventing prices - "cloud bill", "cost allocation", "tagging strategy", "rightsizing", "autoscaling cost", "reserved instances", "savings plan", "egress cost", "log volume cost", "shut down dev environments", "cost per tenant", "unit economics", "FinOps". Works from bills, exports and metrics the person supplies and labels every assumption. Not for the technical design of pipelines or clusters (infrastructure-and-delivery), SLOs (reliability-and-observability), Azure governance and policy (pro-azure), pricing a product to customers or a one-line "what is FinOps" question.
---

# FinOps

## Overview

This skill makes spend understandable and helps weigh cost against reliability and speed.
It never states a price, a discount or a saving from memory.
Prices change by region, date and agreement.
Say "check the current price list and the account's own rates" and work from the person's bill or export.

## When to use

- A bill grew and nobody can say why.
- Costs cannot be split by team, product or tenant.
- A rightsizing, autoscaling or schedule change is on the table.
- A commitment such as a reservation or savings plan is being weighed.
- A logging, metrics or data-transfer line item looks out of proportion.
- Cost per tenant or per request is needed for a business decision.

## When to stay quiet

A definition question ("what is FinOps") needs two sentences.
A React or CSS change, or a SQL query that has no cost angle, needs none of this.
How to build the pipeline or cluster is `infrastructure-and-delivery`.
Reliability targets are `reliability-and-observability`.
Azure policy and landing zones are `pro-azure`.

## Evidence collection

1. Ask for a cost export or a screenshot of the cost view for a stated period, or read one in the repo.
2. Read the IaC and manifests for what actually runs: instance types, replica counts, retention settings, autoscaling bounds.
3. Read utilisation metrics if the person has them.
   Without them, every rightsizing idea is a hypothesis.
4. Ask at most four questions: the period, the main concern, who owns the budget and whether a reliability target limits the options.
5. Record each missing input as UNSET.

## Procedure

1. Split spend by owner using tags or accounts.
   The untagged share is the first finding ([cost-levers.md](cost-levers.md)).
2. Rank line items by size and by growth.
3. For the top items choose the lever that fits: remove, schedule, rightsize, change the architecture or commit.
4. For each lever state the evidence, the saving as an estimate with its assumptions, the risk and how to undo it.
5. Check each change against the reliability targets with `reliability-and-observability`.
6. Compute unit economics only with labelled inputs.

## Decision criteria

- Remove waste before optimising what is needed.
- Rightsize from observed utilisation over a representative period, never from a single day.
- A commitment suits steady baseline load only after rightsizing, since it locks in the wrong size otherwise.
- A saving that removes the redundancy the SLO needs is a cost moved to an outage.
- Prefer a reversible change first.
- Say who pays: shared costs need an allocation rule everyone accepts.

## Worked example

Fictional company Ashgrove runs a multi-tenant document service.
The person pastes an export of last month's spend by service.
Largest lines: compute for the API cluster, log ingestion, outbound data transfer.
Evidence: the export shows 38 percent of spend carries no `team` tag (taken from the pasted file).
The logging pipeline ingests debug level logs from production (`logging.yaml:12`).
Findings:
1. Tag the untagged share before anything else, since nothing can be allocated without it.
2. Production debug logging is a likely driver of ingestion cost.
   Lower the level and sample verbose events.
   Estimate: UNSET until the ingestion volume per source is pulled from the logging tool.
3. Dev clusters run all night.
   A schedule to stop them outside working hours is reversible.
   Saving: estimate from node hours in the export, not from a rule of thumb.
Unit cost: monthly compute plus logging divided by active tenants, with tenant count as an assumption the product owner confirms.

## Difficult case

Finance wants a 20 percent cut.
Do not pick levers to hit a number.
Show the ranked list with evidence and the reliability cost of each.
Let the owners choose and record what was declined and why.

## Failure modes to avoid

- Quoting prices, discounts or savings percentages from memory.
- Rightsizing from peak or average alone.
- Buying a commitment before cleaning up.
- Cutting redundancy that an SLO depends on.
- Allocating shared cost by guess.
- Optimising a line that is two percent of the bill.

## Verification

- Every number cites the export, the file or says "assumption" or "estimate".
- Each lever lists its risk and its undo.
- No lever breaks a stated reliability target.
- The untagged share is stated.
- Unit cost shows its inputs.

## Output

A ranked cost-lever list, a tagging and allocation plan, a schedule proposal or a unit-economics sheet, as the task needs.
Run `/pro-platform:finops` to start.
Sources and what to check are in [sources.md](sources.md).
