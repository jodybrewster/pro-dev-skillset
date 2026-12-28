---
name: azure-landing-zone-review
description: Use for a read-only review of an Azure landing zone or workload's governance and platform setup from infrastructure code and docs - "landing zone review", "review our Azure governance", "management group and subscription layout", "Azure Policy assignments", "private endpoint DNS", "hub-spoke network review", "Virtual WAN", "Defender for Cloud setup", "review this Bicep", "review our Terraform azurerm", "is our Azure foundation sound". Reads Bicep, Terraform, ARM, policy definitions and pipeline files and reports findings with file evidence, severity, remediation and a verification step. Never runs anything that changes a tenant. Not for choosing services for a new workload (azure-solution-design), identity and RBAC design (azure-identity), threat modelling (security-architect), vendor-neutral architecture review (architecture-review) or AWS and GCP.
---

# Azure landing zone review

## Overview

This skill reviews the governance and platform setup of an Azure environment from what is written down: infrastructure code, policy definitions, pipeline files and docs.
It reports defects with evidence, lists unknowns apart from defects and says what it did not look at.
It never deploys, never runs a command that changes a tenant and never approves.
The author decides what to do with the findings.

## When to use

- A landing zone, a platform repository or a workload's infrastructure code needs a structural check.
- A change touches policy assignments, networking, private endpoints, diagnostics, Key Vault or the deployment pipeline.
- Someone asks whether the foundation is sound or what is missing.

## When to stay quiet

- Choosing compute, messaging or data services for a new workload goes to `azure-solution-design`.
- Managed identity, workload identity federation and role scoping go to `azure-identity`.
- A security threat model goes to `security-architect`.
- AWS, GCP and on-premises-only setups are out of scope.
- A change with no infrastructure, policy or pipeline content needs no review.

## Procedure

1. Name the target: a repository path, a folder of infrastructure code, a diff range or a design doc.
   Record what is in scope and what is not.
2. Detect the tooling: Bicep, Terraform, ARM or a mix, the pipeline system and where policy lives.
   List the files you will read before reading them.
3. Walk the areas below.
   Open each file before you cite it.
   Skip an area that has nothing in the target and list it under not reviewed.
4. For every finding give an id, the area, severity, evidence as `path:line`, impact as a concrete failure, remediation and a verification step.
   Put anything you cannot confirm from the files under unknowns with the question, why it matters and who can answer.
5. Open with the counts line described under Report and finish with the not-reviewed list.

When subagents are available and the target is large, hand the `azure-reviewer` subagent the target and scope and nothing else.
Otherwise run the pass yourself and say it was not independent.

## Areas

Each area has a sidecar with the checks and the common failures.

- Management groups, subscriptions, Azure Policy, naming, tagging and RBAC at scale: [governance.md](governance.md).
- Hub-spoke or Virtual WAN, private endpoints, private DNS zones, egress and firewall: [networking-private-connectivity.md](networking-private-connectivity.md).
- Bicep and Terraform quality, state, what-if and plan in CI, drift: [iac-review.md](iac-review.md).
- Defender for Cloud, diagnostic settings, Key Vault, backup and recovery: [operations-baseline.md](operations-baseline.md).
- Designing a landing zone rather than reviewing one: [landing-zone-design.md](landing-zone-design.md).
- Rolling Azure Policy out and diagnosing a policy that does not act: [policy-rollout-and-diagnosis.md](policy-rollout-and-diagnosis.md).
- Current Microsoft pages these checks rest on, with the date they were read: [sources.md](sources.md).

## Read-only rules

- Read files and run read-only git commands.
- Never run `az deployment`, `az policy assignment create`, `terraform apply`, `azd up` or any remediation.
- `terraform plan` and `az deployment ... what-if` need tenant credentials and read state.
  Do not run them.
  Ask the person to run them and paste the output, then review that output.
- Suggest read-only queries for the person to run, such as `az policy state summarize` or an Azure Resource Graph query. Wait for the output.
- When the code says one thing and the person says the tenant does another, the tenant is the unknown.
  Name it and do not guess.

## Report

Open with this line: `blockers: <n>  majors: <n>  minors: <n>  unknowns: <n>  not reviewed: <n>`.
When the first three are zero, say "No landing zone findings in the reviewed scope."
That line is not an approval.
Then give the findings table (id, severity, area, evidence, impact, remediation, verify) with Blocker first, the unknowns table and the not-reviewed list.

Severity:

- Blocker: a path to data exposure, an unrecoverable state or a change that cannot be rolled back.
- Major: a defect that breaks under realistic use, failure or growth, or makes governance unenforceable.
- Minor: a weakness that does not threaten correctness.

Never invent prices, SLA numbers or compliance conclusions.
Zero findings is a valid result.
