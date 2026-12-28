---
name: azure-identity
description: Use to design or review Entra ID and managed identity use on Azure - "managed identity", "Entra ID", "workload identity federation", "GitHub Actions to Azure without secrets", "AKS workload identity", "Azure RBAC role", "least privilege on Azure", "Key Vault access", "remove client secrets", "app registration", "Conditional Access", "PIM", "multi-tenant Entra app". Read-only: never creates an app registration, a secret or a role assignment and never runs a state-changing az command. Not for landing zone or governance review (azure-landing-zone-review), compute or messaging selection (azure-solution-design), security threat modelling (security-architect), deploying or provisioning, AWS or GCP.
---

# Azure identity

## Overview

This skill designs or reviews how workloads and people authenticate to Azure and what they may do.
The default stance: no stored secrets, one identity per workload per environment, the narrowest built-in role at the narrowest scope.
It reads files and answers.
Facts are as documented on 2026-12-28; verify current behaviour, limits and role names on Microsoft Learn.

## When to use

- A service needs to call Azure resources and the question is which identity type to use.
- A pipeline or cluster should reach Azure without a client secret.
- Roles and scopes need choosing or an existing assignment set needs a review.
- A B2B SaaS must decide between a multi-tenant app and per-tenant isolation.

Tenant, privileged access, break-glass and customer identity structure are in [tenant-and-access-topology.md](tenant-and-access-topology.md).

## When to stay quiet

An answer that fits in one line ("what is the built-in role for reading blobs") needs none of this.
Landing zone and policy design is `azure-landing-zone-review`.
Choosing compute or messaging is `azure-solution-design`.
Threat modelling goes to `security-architect`.
Creating identities, secrets or assignments is not done here; give the person the design and let them apply it.

## Evidence collection

1. Read infrastructure code (Bicep, Terraform, ARM), `appsettings*.json`, environment files, Dockerfiles, Helm values and pipeline files.
2. Search for secrets: client secret, connection string with a key, SAS token, `AZURE_CLIENT_SECRET`, service principal JSON in a pipeline variable.
3. List every caller and every target resource with the access it needs (read, write, data plane or control plane).
4. Ask at most four questions: which environments exist, who runs the pipeline, whether tenants are separate customers and whether humans need standing access.
5. Suggest read-only queries for the person to run and paste back, for example `az role assignment list --scope <scope> --output table`.
   Never run one that changes state.

## Procedure

1. Choose the identity type with [managed-identity.md](managed-identity.md).
2. Remove the secret: managed identity for Azure-hosted code, workload identity federation for GitHub Actions and AKS pods.
3. Choose the role and scope with [rbac-scoping.md](rbac-scoping.md).
4. Put Key Vault access on Azure RBAC and give a workload only the data-plane role it needs.
5. For humans: Conditional Access for sign-in conditions, PIM for time-limited elevation, no standing Owner.
6. For an existing setup run [review-checklist.md](review-checklist.md).
7. Write the result as a table: caller, identity, role, scope, why, secret removed.

## Decision criteria

- Managed identity before app registration; app registration only when the caller is outside Azure and federation is unavailable.
- User-assigned when the identity is shared across resources, must exist before the resource or must survive its redeploy; system-assigned when it is one resource with one lifecycle.
- Federated credentials before client secrets and certificates.
- Built-in roles before custom roles.
- Data-plane roles for data access; a control-plane role such as Reader does not read blob contents.
- Resource scope before resource group, resource group before subscription.
- One identity per workload per environment; never share a production identity with test.

## Worked example

Fictional company Quillmark has an order API on Container Apps, a Service Bus namespace, a Storage account for invoices and a GitHub Actions deploy pipeline with a stored service principal secret.
Findings: the pipeline secret and a storage account key in `appsettings.json`.
Design: a user-assigned managed identity per environment for the API with Azure Service Bus Data Receiver on the queue and Storage Blob Data Contributor on the invoices container.
The pipeline uses a federated credential scoped to the repository and the production environment, with a deploy role on the resource group only.
Result: no client secret and no storage key remain.
Test the pipeline by running it on a non-production environment first.

## A difficult case

A B2B SaaS has 200 customers and asks whether each should get its own app registration.
Default to one multi-tenant app and isolate in the data layer with tenant ID from the validated token claim.
Move a customer to its own registration or tenant only for a stated contractual or regulatory reason.
Say that the choice has consent, support and operations costs, then hand the isolation threat analysis to `security-architect`.

## Failure modes to avoid

- Reader assumed to cover data access.
- Owner or Contributor at subscription scope for a pipeline.
- One shared identity across dev, test and production.
- A federated credential with a wildcard subject wider than needed.
- Replacing a secret with a longer-lived secret or a certificate in the repo.
- A custom role created before a built-in one was checked.
- Creating or rotating a secret as part of the answer.

## Output

An identity table, the role and scope per row, the secrets to remove with their file paths, the human access model and a list of read-only queries for the person to run.
List what to verify on current Microsoft pages.
Sources are in [sources.md](sources.md).

## Verification

- Every caller maps to one identity and one or more role-scope pairs with a reason.
- No row relies on a stored secret unless the reason is written down.
- No scope is wider than the need.
- Each data access row names a data-plane role.
- No state-changing command was run or suggested as part of the skill itself.
