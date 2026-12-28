---
name: infrastructure-and-delivery
description: Use to design or review infrastructure as code, container images, Kubernetes manifests and CI/CD pipelines - "terraform module", "terraform state", "bicep what-if", "drift", "Dockerfile", "multi-stage build", "kubernetes deployment", "liveness probe", "resource limits", "PodDisruptionBudget", "network policy", "helm chart", "GitHub Actions workflow", "harden the workflow", "stored cloud access key", "permissions write-all", "Azure DevOps pipeline", "OIDC instead of secrets", "pin actions by sha", "promote between environments". Reads the repo's real files and returns concrete changes. Not for the go/no-go on a release or a deploy (pro-ship ship and deployed), Azure landing zones and governance (pro-azure), SLOs and alerting (reliability-and-observability), cost trade-offs (finops), threat modelling (security-architect) or a one-line "what is DevOps" question.
---

# Infrastructure and delivery

## Overview

This skill designs and reviews the path from a commit to a running workload: the infrastructure code, the container, the cluster manifest and the pipeline that moves them.
It works from the files in the repo.
It never deploys, never rolls back and never decides whether a release goes out.
Release decisions belong to `/pro-ship:ship` and the record of a finished deploy to `/pro-ship:deployed`.

## When to use

- A Terraform or Bicep change, a new module, a state or environment layout question.
- A Dockerfile, compose file or image build to write or tighten.
- A Kubernetes Deployment, Helm chart or Kustomize overlay to write or review.
- A GitHub Actions or Azure DevOps pipeline to write, harden or speed up.
- Promotion between environments, protection rules or a rollback path to design.

## When to stay quiet

A React question, a CSS change, a SQL query or a general "what is DevOps" question needs none of this.
Answer in a line and stop.
Azure subscription layout, policy and management groups are `pro-azure`.
SLO and alert design is `reliability-and-observability`.
Spend questions are `finops`.
Deciding whether to release is `/pro-ship:ship`.

## Evidence collection

1. List the files in scope: `**/*.tf`, `**/*.bicep`, `**/Dockerfile`, `**/docker-compose*.yml`, `**/k8s/**`, `**/helm/**`, `.github/workflows/**`, `azure-pipelines*.yml`.
2. Read the entry points first: the root module, the base image line, the Deployment, the workflow triggers and permissions.
3. Find where state lives, which environments exist and how a change reaches each one.
4. Ask at most four questions, only for what files cannot answer: who operates it, which environments exist, what a failed deploy costs and which cloud or cluster version applies.
5. Mark anything not found as UNSET or unknown.
   Never invent a version, a quota, a price or a service-level target.

## Procedure

1. Name the layer in play: IaC ([iac.md](iac.md)), container or cluster ([containers-and-kubernetes.md](containers-and-kubernetes.md)) or pipeline ([ci-cd.md](ci-cd.md)).
2. Walk that sidecar's checklist against the files and record each gap with its file and line.
3. Rank gaps by blast radius: a stored cloud secret or a public endpoint outranks a missing cache.
4. Propose the smallest change that closes each gap and the check that proves it.
5. Check the rollback path for every change: how is it undone and who does it.
6. Hand release decisions to `/pro-ship:ship` and threat questions to `security-architect`.

## Decision criteria

- Prefer identity federation over stored credentials everywhere a provider supports it.
- Prefer a plan or what-if step that a human reads before any apply.
- Prefer small, reversible changes that roll back with the same pipeline that rolled them out.
- Pin what executes: actions by commit sha, images by digest or an exact tag, providers by version constraint with a lock file.
- A resource with no owner tag or no stated environment is unfinished.
- Add a control only when it blocks a named failure.

## Worked example

Fictional company Fernwick ships a web API from a repo with `main.tf`, a Dockerfile and `.github/workflows/deploy.yml`.
The workflow runs on every push, uses `actions/checkout@main`, sets `permissions: write-all` and reads `AWS_SECRET_ACCESS_KEY` from repository secrets.
Findings in blast-radius order:
1. A stored cloud key (`deploy.yml:14`).
   Replace it with an OIDC role the workflow assumes, scoped to one repo and one branch or environment, with `id-token: write` on that job only.
2. `permissions: write-all` (`deploy.yml:6`).
   Set `contents: read` at the top and widen per job.
3. `actions/checkout@main` (`deploy.yml:11`).
   Pin to a full commit sha with the version in a comment.
4. No plan step before apply (`deploy.yml:20`).
   Add `terraform plan` on pull requests, post the plan and apply only from `main` through a protected environment with a required reviewer.
Rollback: re-run the previous commit through the same protected environment.
Release go or no-go stays with `/pro-ship:ship`.

## Difficult case

The team has one shared state file for dev and prod and a second team applies by hand from laptops.
Do not tell them to split everything at once.
First lock the state with a backend that supports locking, then move prod to its own state and its own pipeline identity, then retire the manual applies one environment at a time.
Say what each step risks and what proves it worked (a plan that shows no diff).

## Failure modes to avoid

- Reviewing a pipeline without opening the workflow files.
- Recommending a control that the platform in use cannot enforce.
- Naming tool versions, limits or prices from memory; say "check current documentation".
- Treating a green plan as permission to apply to prod.
- Hardening the build while leaving a manual path around it.
- Turning a one-file question into an estate redesign.

## Verification

- Every gap cites a file and line the reviewer opened.
- Each proposed change has a rollback and a check that fails before and passes after.
- No stored cloud secret remains in the proposed pipeline.
- Third-party actions are pinned by sha in the proposal.
- Unknowns are listed apart from defects.

## Output

A ranked findings list or a proposed change, as the task needs.
For an independent pass send the files to the `platform-reviewer` agent through `/pro-platform:delivery`.
Record costly decisions with `/pro-ai-sdlc:adr` (or `/pro-ai-sdlc-egm:adr`) when one of those is installed, otherwise as a decision section in the output.
Sources for the guidance are in [sources.md](sources.md).
Read on demand: [supply-chain-security.md](supply-chain-security.md) for pipeline trust, provenance and signing, [progressive-delivery.md](progressive-delivery.md) for canary, blue-green and flags, [kubernetes-operations.md](kubernetes-operations.md) for diagnosing pods and upgrades and [iac-operations.md](iac-operations.md) for state, plans, drift and modules.
