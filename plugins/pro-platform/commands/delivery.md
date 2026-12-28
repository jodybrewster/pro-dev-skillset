---
description: Design or review infrastructure as code, containers, Kubernetes manifests and CI/CD pipelines from the repo's real files. Returns ranked findings and the smallest change that closes each. Never deploys and never decides a release.
argument-hint: '[path, pipeline, manifest or the delivery question]'
---

Use the `infrastructure-and-delivery` skill on `$ARGUMENTS`.

Read the files the arguments point at (Terraform, Bicep, Dockerfile, manifests, workflows) before answering.
Ask at most four questions and mark anything the files do not answer as UNSET.
Never invent versions, limits, prices or service-level targets.
For an independent pass, dispatch the `platform-reviewer` subagent with only the target and the scope.
When subagents are not available, run the review yourself and say the pass was not independent.
Release go or no-go belongs to `/pro-ship:ship` and the record of a finished deploy to `/pro-ship:deployed`.
Azure landing zones and governance belong to `pro-azure`.
Reliability targets and alerting are `/pro-platform:reliability`.
