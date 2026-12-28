---
description: Design an Azure solution against explicit constraints - compute, messaging, data, regions, recovery, monitoring and cost - comparing options including keeping what exists.
argument-hint: '[the workload, the constraints (availability, RTO, RPO, budget, regions) and the repository involved]'
---

Use the `azure-solution-design` skill on `$ARGUMENTS`.

State the workload in one sentence and read the infrastructure code, app settings and pipeline files the arguments point at.
Ask at most four questions and mark every target the person has not given as UNSET.
Compare at least two Azure options plus keeping what exists and recommend one with reasons.
Never run an `az` command that changes anything and never provision.
For vendor-neutral option analysis use `/pro-architecture:solution`.
For identity and access use `/pro-azure:identity`.
