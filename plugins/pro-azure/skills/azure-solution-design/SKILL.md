---
name: azure-solution-design
description: Use to design or choose services for an Azure workload against explicit constraints - "Azure architecture", "which Azure compute", "App Service or Container Apps", "AKS or Functions", "Service Bus or Event Grid", "Event Hubs or Storage Queues", "Azure SQL or Cosmos DB", "Azure RTO RPO", "zone redundancy", "Azure Site Recovery", "paired region", "Azure cost estimate", "reservation or savings plan" - compare at least two options plus keeping what exists, with a decision procedure and estimates labelled with assumptions. Needs no tenant access and never provisions or changes anything. Not for landing zone or governance review (azure-landing-zone-review), vendor-neutral solution design (solution-architecture), identity and RBAC (azure-identity), deploying or provisioning anything, AWS or GCP.
---

# Azure solution design

## Overview

This skill turns a workload and its constraints into an Azure design: compute, messaging, data, regions, recovery, monitoring and cost.
It adds Azure-specific judgment to `solution-architecture`, which owns the vendor-neutral method (options, weighted criteria, ADRs).
Every claim traces to a file, a document the person named or a dated assumption.
Service limits and SKU facts move; each one in the sidecars is dated and must be checked against current Microsoft documentation before it drives a decision.
It works from files and answers only.
It never touches a subscription.

## When to use

- A workload needs a home on Azure or an existing one is being reshaped.
- The question is "App Service or Container Apps", "Service Bus or Event Grid", "Azure SQL or Cosmos DB" or similar.
- Availability, RTO or RPO must be mapped to zone redundancy, backup, Azure Site Recovery or multi-region.
- A cost trade-off is needed without a live subscription.

## When to stay quiet

A CSS change or an Azure question answerable in one line needs none of this.
Answer it and stop.
Landing zone, policy, management group and tagging review is `azure-landing-zone-review`.
General option analysis with no Azure decision in it is `solution-architecture`.
Identity, RBAC and secrets are `azure-identity`.
Deep schema and query modelling is `pro-database`.
Deploying, provisioning and running `az` commands that change state are out of scope.
AWS and GCP are out of scope.

## Evidence collection

1. Restate the workload in one sentence.
2. Read what exists: Bicep, Terraform, ARM files, `appsettings*.json`, Dockerfiles, pipeline files, any architecture notes.
3. List the targets the person gave: availability, RTO, RPO, latency, peak load, budget, data residency, team skills.
   Mark each missing one UNSET.
   Never invent an SLA, an RTO, an RPO or a price.
4. Ask at most four questions, only for what files cannot answer: the business cost of an hour down, the data loss the business accepts, the allowed regions and who operates the service.
5. Separate measured evidence (a dashboard or load test the person supplied) from estimates (everything else).

## Procedure

1. Compute: run the decision procedure in [compute-selection.md](compute-selection.md).
2. Messaging: pick per interaction, not per system, using [messaging-selection.md](messaging-selection.md).
3. Data: choose one system of record per entity with [data-and-storage.md](data-and-storage.md).
4. Regions and cost: apply [cost-and-regions.md](cost-and-regions.md).
5. Recovery: map the stated RTO and RPO using [resilience-and-recovery.md](resilience-and-recovery.md) and choose the pattern and the drill with [dr-pattern-selection.md](dr-pattern-selection.md).
   For a Well-Architected review use [well-architected-review.md](well-architected-review.md).
   For a bill that moved or a cost practice use [cost-management-practice.md](cost-management-practice.md).
6. Monitoring baseline: Application Insights (workspace-based) for the app, one Log Analytics workspace per environment and region policy, Azure Monitor alerts on the user-facing signal first, a dashboard of the availability target.
7. Compare at least two Azure options plus keeping what exists, then recommend one.
   Use the weighted table from `solution-architecture` when pro-architecture is installed; otherwise score each option against the stated constraints in a plain table with one row per criterion.
8. Record costly decisions with `/pro-ai-sdlc:adr` when that plugin is installed; otherwise write them as a decision section in the output.

## Decision criteria

- Take the most managed option that still meets the hard constraint; each step down in abstraction adds an operations cost the team must be able to carry.
- The product of the availabilities (measured or targeted) on the critical path is the expected availability if failures are independent.
  An SLA is a credit threshold, typically below actual availability, so the product of the SLAs is a contractual floor estimate and not an expectation.
  Neither is an upper bound: correlated failures can land above the product and anti-correlated ones below it.
  A shared dependency is a serial element that lowers the composite when it is counted.
  Keep three things apart: the contractual SLA (a commitment with service credits), measured availability from the person's monitoring and the design target (SLO).
  A redundant pair gets credit only for failover that is fast and shown to work, because detection and failover time count as downtime.
  Do not recommend a redesign from SLA arithmetic alone: ask for incident history, the dependency map with shared dependencies, failure correlation and the cost of downtime.
  Detail and a worked counterexample are in [resilience-and-recovery.md](resilience-and-recovery.md).
  Verify each SLA on the current Microsoft SLA page.
- Prefer zone redundancy inside one region before a second region; add a second region only for a stated regional-outage need or residency split.
- Reversibility: choose the option easiest to move away from when two are close.
- Retaining what exists stays in the table with the cost of the problem it leaves.

## Worked example

Fictional company Quillmark runs a multi-tenant order service: an ASP.NET Core API, a TypeScript BFF, Azure SQL, a Cosmos DB catalog cache, Service Bus and a mobile client.
The target is 99.9 percent availability and RPO is UNSET.
Peak load is 40 orders a second per the load dashboard the person supplied (measured); growth is an estimate.

Compute options: (A) keep the current VMs, (B) Container Apps for the API and BFF, (C) App Service for both, (D) AKS.
A leaves patching with a one-person platform team.
D adds Kubernetes operations the team cannot staff.
B and C both fit; C wins on familiarity if no scale-to-zero or sidecar need exists, B wins if background consumers must scale on queue depth.
Recommendation: B, with zone redundancy on, minimum two replicas.

Messaging: orders go through a Service Bus queue with sessions keyed by tenant and order only where per-order ordering matters.
Enable duplicate detection with a window longer than the sender retry horizon and set MessageId from the order ID.
The window is not enough alone, because redelivery after a consumer crash is normal under peek-lock.
The consumer must be idempotent: store the processed MessageId or the order version in the same transaction as the effect.
Poison messages go to the dead-letter queue with an alert and a replay runbook.

Recovery: with RPO UNSET, show two tiers.
Tier 1 is zone-redundant Azure SQL and Service Bus Premium with zone redundancy, restoring from backup after a regional loss.
Tier 2 adds a geo-replica or failover group and Service Bus geo-replication, at a higher cost.
Ask the product owner which loss is acceptable before choosing.
Hand tenant isolation and threat analysis to `security-architect`.

## A difficult case

The person wants "active-active in two regions" with no RTO or RPO stated and a small budget.
Do not build it.
Show the cost multiplier as an estimate with assumptions, show what zone redundancy plus tested backup restore already delivers and ask what an hour of outage costs.
Offer the multi-region design as a priced option with its operations burden: data conflict handling, failover drills, twice the deployments.

## Failure modes to avoid

- Choosing a service before the criteria are written.
- Quoting a price or SLA from memory instead of citing the calculator or SLA page with a date.
- Calling the product of SLAs an upper bound or a guarantee or treating a published SLA as measured availability.
- Crediting a redundant pair with 1-(1-a)^2 when failover is manual, slow or never drilled.
- Treating a region pair as a backup plan without a tested restore.
- Treating Service Bus duplicate detection as exactly-once processing.
- A multi-region design nobody has failed over.
- Ignoring egress and cross-zone traffic in the cost view.
- Skipping the retain-as-is option.

## Output

An options table with a recommendation, the compute and messaging choices with trade-offs, data ownership per entity, the recovery mapping with UNSET targets named, a monitoring baseline, a cost view with its assumptions and a list of items to verify on current Microsoft pages.
Use the Azure Pricing Calculator for numbers; label any figure an estimate.
When pro-architecture is installed, send the finished design to `architecture-review`; otherwise list the open risks for a human reviewer.

## Verification

- At least two Azure options plus keeping what exists are scored.
- Each target is given, cited or UNSET.
- Every availability percentage is labelled as a contractual SLA, a measurement or a design target.
- Each limit or SKU fact carries a date and the verify-current note.
- Duplicate-delivery handling names both the broker feature and the idempotent consumer.
- No command that changes state was run or suggested.
- Sources are listed in [sources.md](sources.md).
