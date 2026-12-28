---
description: Design or review Entra ID and managed identity use for an Azure workload - identity type, workload identity federation, RBAC scope, Key Vault access and removal of client secrets.
argument-hint: '[the workload, the pipeline or cluster and the repository or config to review]'
---

Use the `azure-identity` skill on `$ARGUMENTS`.

State the workload and the callers in one sentence and read the infrastructure code, app settings and pipeline files the arguments point at.
Ask at most four questions.
Stay read-only: never create an app registration, a secret or a role assignment.
Suggest read-only `az role assignment list` queries for the person to run and paste back.
Hand threat modelling to `security-architect`.
For the landing zone or governance side use the `azure-landing-zone-review` skill.
