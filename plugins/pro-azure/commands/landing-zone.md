---
description: Read-only review of an Azure landing zone or workload's governance and platform setup from Bicep, Terraform, ARM, policy and pipeline files. Findings with file evidence, severity, remediation and a verification step. Never changes a tenant and never approves.
argument-hint: '[repository path, infrastructure folder, diff range or branch]'
---

Use the `azure-landing-zone-review` skill on `$ARGUMENTS`.

Pick the target from the argument.

- A path to a repository or folder of infrastructure code: review that code and the docs beside it.
- A diff range, branch or the word "diff": review that diff and the files it touches.
- Nothing: review the current branch against its merge base with the default branch.

When subagents are available and the target is large, dispatch the `azure-reviewer` subagent with only the target and the scope.
Otherwise run the review yourself and say the pass was not independent.

This is read-only.
Never run a deployment, a policy assignment, `terraform apply` or any command that changes a tenant.
Ask the person to run `what-if` or `plan` and paste the output when you need it.
For choosing services use `/pro-azure:design`.
For identity and RBAC use `/pro-azure:identity`.
