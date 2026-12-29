# pro-platform capability map

The standard is a senior platform engineer or site reliability engineer: someone who owns how code reaches production, how production stays up, how failure is detected and learned from and what it costs.
This file maps that scope to what the plugin ships.
It is not loaded by any skill.
"Demonstrated" stays "not yet" until a live eval run is recorded; static checks and lexical routing do not count.
No target, price or service-level figure appears here: those come from the owner of the service.

## Scope

A senior platform engineer or SRE is responsible for:

- infrastructure defined as code with safe change and recoverable state;
- build and delivery pipelines that are fast, trustworthy and hard to subvert;
- container images and cluster workloads that run reliably and securely;
- release mechanics that limit blast radius and allow quick reversal;
- service level objectives and alerts that reflect user experience;
- telemetry that lets anyone ask new questions of a running system;
- incident response, diagnosis and learning;
- capacity, recovery and cost.

## Core responsibilities

1. Infrastructure as code: Terraform and Bicep layout, state, plans, drift, modules.
2. CI/CD: least-privilege pipelines, identity federation, pinned dependencies, protected environments.
3. Containers and Kubernetes: images, resources, probes, disruption, network policy, upgrades.
4. Release mechanics: rolling, blue-green, canary, feature flags, compatibility.
5. Reliability: SLIs, SLOs, error budgets, burn-rate alerts.
6. Observability: OpenTelemetry traces, metrics, logs and propagation.
7. Incident response: roles, diagnosis, communication, postmortems.
8. Capacity and recovery: forecasts, drills, restore tests.
9. Cost: visibility, allocation, levers.

## Specialist disciplines

- Supply chain security: provenance, signing, trust boundaries in pipelines.
- Kubernetes operations: diagnosis from events and node state, upgrade planning.
- State surgery and drift management.
- Alert design: symptom paging, noise reduction.
- Chaos and game days.
- FinOps allocation and commitment decisions.

## Advanced workflows

- Review a plan or what-if as a reviewer and stop an unsafe apply.
- Harden a workflow against untrusted pull request code.
- Choose a rollout strategy under data and traffic constraints.
- Diagnose restarts or an outage from partial evidence without adopting the first story.
- Write a postmortem whose actions change something.
- Plan a cluster upgrade with a rollback story.

## Supporting tools

- The read-only `platform-reviewer` agent through `/pro-platform:delivery`, `/pro-platform:reliability` and `/pro-platform:finops`.
- Companions: `/pro-ship:ship` for release go or no-go, `/pro-ship:deployed` for the record, `/pro-ai-sdlc:incident` for the incident record.
- Hand-offs: `pro-security` for audits, `pro-azure` for landing zones and governance, `pro-database` for backup mechanics and query work.
- Optional upstream: `LukasNiessen/kubernetes-skill` through `kubernetes-skills-bridge` (row `kubernetes-skill`, opt-in).

## Authoritative references

- Google SRE book and workbook (SLOs, burn-rate alerting, postmortems).
- OpenTelemetry documentation and semantic conventions.
- Kubernetes documentation (probes, PDB, network policy, eviction, autoscaling).
- Terraform and Bicep documentation (state, refactoring, what-if, deployment stacks).
- GitHub Actions security hardening, SLSA, Sigstore, OpenSSF Scorecard.
- FinOps Foundation framework, cloud provider well-architected reliability guidance.
- Full list with URLs in each skill's `sources.md`.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
| --- | --- | --- | --- | --- |
| IaC layout, plan review, modules | infrastructure-and-delivery: iac.md | shipped | infrastructure-and-delivery-fires | not yet |
| State operations, drift, Bicep stacks and modes | infrastructure-and-delivery: iac-operations.md | shipped | platform-terraform-destroy-ask-fires | not yet |
| CI/CD least privilege, OIDC, pinned actions | infrastructure-and-delivery: ci-cd.md | shipped | infrastructure-and-delivery-fires | not yet |
| Pipeline supply chain, provenance, signing | infrastructure-and-delivery: supply-chain-security.md | shipped | none | not yet |
| Image build and manifest hygiene | infrastructure-and-delivery: containers-and-kubernetes.md | shipped | infrastructure-and-delivery-fires | not yet |
| Kubernetes diagnosis, sizing, upgrades | infrastructure-and-delivery: kubernetes-operations.md | shipped | platform-k8s-restarts-red-herring-fires | not yet |
| Kubernetes failure-mode library (EKS, GKE, AKS, GitOps) | upstream LukasNiessen/kubernetes-skill through kubernetes-skills-bridge (row kubernetes-skill) | optional upstream | none | not yet |
| Rollout strategies and compatibility | infrastructure-and-delivery: progressive-delivery.md | shipped | platform-rollout-strategy-constraint-fires | not yet |
| SLIs, SLOs, error budgets, burn-rate alerts | reliability-and-observability: slos-and-alerting.md | shipped | reliability-and-observability-fires | not yet |
| OpenTelemetry and context propagation | reliability-and-observability: opentelemetry.md | shipped | reliability-and-observability-fires | not yet |
| On-call, severity, runbooks | reliability-and-observability: incident-readiness.md | shipped | none | not yet |
| Incident diagnosis and postmortems | reliability-and-observability: incident-diagnosis-and-postmortems.md | shipped | platform-incident-expired-cert-red-herring-fires | not yet |
| Capacity planning and recovery drills | reliability-and-observability: capacity-and-recovery.md | shipped | none | not yet |
| Cost visibility and levers | finops: cost-levers.md | shipped | finops-fires | not yet |
| Alert quality audit (noise, ownership, flapping) | slos-and-alerting.md covers principles only | gap | none | not yet |
| Dashboards as code and Prometheus or log query design | none | gap | none | not yet |
| Service mesh, ingress and DNS operations | none | gap | none | not yet |
| Helm chart and Kustomize authoring depth | containers-and-kubernetes.md mentions, upstream row kubernetes-skill covers manifests | gap | none | not yet |
| GitOps controller operation (Argo CD, Flux) | none | gap | none | not yet |
| Policy as code (admission, Terraform policy) | none | gap | none | not yet |
| Chaos and fault injection design | incident-readiness.md covers game days only | gap | none | not yet |
| Azure landing zones and governance | pro-azure | out of scope | none | not yet |
| Release go or no-go | pro-ship | out of scope | platform-rollout-strategy-constraint-fires (hand-off line) | not yet |
| Security audit and threat model | pro-security | out of scope | none | not yet |
| Query and index tuning, backup mechanics | pro-database | out of scope | platform-sql-index-stays-quiet | not yet |

Counts: 13 shipped, 1 optional upstream, 7 gaps, 4 out of scope (counting rows).

## Ranked gap list

1. Alert quality audit: needs a reference with a worked review of a noisy rule set (ownership, flapping, inhibition, paging versus ticketing); one fixture and a case.
2. Observability backends: dashboards as code and query design need the documentation of the specific backend the person uses, so the work waits on a stack choice.
3. Helm, Kustomize and GitOps operation: the opt-in upstream row `kubernetes-skill` covers manifests and controllers; the bridge is `kubernetes-skills-bridge` and the install was checked in a scratch directory, but no eval covers it yet.
4. Policy as code: admission control and Terraform policy checks need a short reference and a decision table (what to enforce versus warn).
5. Service mesh, ingress and DNS operations: large area with product-specific behaviour; document only on request for a named product.
6. Chaos design: extend incident-readiness with a fault-injection reference once a team asks for it.
7. No eval covers supply-chain security, capacity and recovery or incident readiness; each needs a fixture.
8. Live eval runs: none recorded, so every "demonstrated" cell is "not yet".
