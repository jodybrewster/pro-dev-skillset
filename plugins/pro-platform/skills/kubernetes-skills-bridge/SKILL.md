---
name: kubernetes-skills-bridge
description: Bridge to the community kubernetes-skill (KubeShark) - a failure-mode-first workflow for writing, reviewing, refactoring or migrating Kubernetes manifests, Helm charts, Kustomize overlays, cluster policies and EKS, GKE, AKS, OpenShift, GitOps controller or observability stack work, with reference files for insecure workload defaults, resource starvation, network exposure, privilege sprawl, fragile rollouts and API drift. Use when the task is manifest, chart or overlay authoring or review in depth and the person wants that upstream workflow. This is a BRIDGE (not vendored); the skill installs via /pro-core:pro-dev install (opt-in). For diagnosing restarts, sizing, upgrades and rollbacks use infrastructure-and-delivery.
---

# kubernetes-skills-bridge

This is a bridge, not a vendored skill.
The engine is one upstream skill, `kubernetes-skill`, from [LukasNiessen/kubernetes-skill](https://github.com/LukasNiessen/kubernetes-skill) (MIT), pinned to commit `34f93c1e409156958cc7c410ab1aa88ab512f10f` and installed with the [`npx skills add`](https://github.com/vercel-labs/skills) CLI.
It is deliberately not copied into this marketplace.
The registry row is `kubernetes-skill` and it is opt-in.

## When to route here

Route to `kubernetes-skill` (install name in `code`) when the ask is one of these:

- Write, review or refactor manifests, a Helm chart or a Kustomize overlay and the person wants a failure-mode checklist beyond the pro-platform references.
- Provider-specific work on EKS, GKE, AKS or OpenShift, or on a GitOps controller or an observability stack, where the upstream `references/conditional/` files apply.
- Check manifests against API drift, workload security defaults, resource requests and limits, network exposure or rollout fragility.

Stay in `infrastructure-and-delivery` for diagnosing restarts or an outage from events and node state, sizing, cluster upgrade planning and rollback, image build hygiene, CI/CD and IaC.
Stay quiet for a one-line `kubectl` question or a question about what a pod is.

## How to use the bridge

1. Run pro-platform's own evidence steps first.
   The upstream skill does not read the repository, so gather the cluster version, distribution, namespace, workload type and deploy method yourself with `infrastructure-and-delivery` before loading it.
2. Check whether the skill is installed.
   Upstream skills land in `.claude/skills/<install-name>/SKILL.md` (project scope) or the same path under the user's skills folder (user scope).
   - If present: load that `SKILL.md` and follow it.
   - If absent: tell the person this is a bridge and the skill is not installed, tell them to run `/pro-core:pro-dev install` (or `/pro-platform:install`), then stop.
     Never install it yourself.
3. Defer to the upstream skill for the manifest work.
   Do not reimplement its steps here.
4. Where the upstream skill and the documentation for the cluster's Kubernetes version disagree, the documentation wins.
   The upstream is a young single-maintainer project pinned at one release, so its API versions and defaults can lag.
5. The install copies the whole upstream repository folder into `.claude/skills/kubernetes-skill/`, including a docs site source that is not part of the skill.
   Read any file before running it and ask the person first.
   Nothing in this bridge authorizes running third-party code.

## Keeping the skill installed and current

Use the `/pro-core:pro-dev` command (in pro-core):

- `/pro-core:pro-dev check` - report whether the install name is present and where.
- `/pro-core:pro-dev install` (or `/pro-platform:install`) - asks about the row and installs it on a yes.
- `/pro-core:pro-dev update` - re-run the install.
  The pinned commit lives in pro-core's engine registry, so it moves only in a reviewed pro-core release and a new upstream revision is read first.

---

_Bridge to [LukasNiessen/kubernetes-skill](https://github.com/LukasNiessen/kubernetes-skill) (MIT, Copyright 2025 Lukas Niessen). No upstream content is vendored here; this file is an original pointer and router. Install and license terms are governed by the upstream repo._
