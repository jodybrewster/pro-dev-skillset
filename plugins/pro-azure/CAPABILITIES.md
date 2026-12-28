# pro-azure capabilities

The capability map for this plugin: what an Azure principal architect is responsible for, where each part lives and what is missing.
No skill loads this file automatically.
Status values: shipped, optional upstream, gap, out of scope with its owner.
The Demonstrated column stays "not yet" until a live eval run is recorded; static checks and lexical routing do not count.
Nothing in this plugin provisions, deploys or changes a tenant.

## Scope

An Azure principal architect is accountable for these outcomes.

- Workloads sit on the right Azure services for their stated constraints and the trade-offs between the Well-Architected pillars are explicit.
- The platform (management groups, subscriptions, policy, network, identity, monitoring) lets teams ship safely and cheaply without per-team negotiation.
- Identity has no stored secrets, access is least-privilege and privileged access is time-bound.
- Recovery targets are derived from business impact, mapped to a pattern and proven by a drill.
- Spend is visible, owned and tied to units of business value.
- Governance is enforced by code and policy, rolled out without breaking existing work.
- Migration to Azure is sequenced and reversible.

## Core responsibilities

1. Service selection (compute, messaging, data, storage, regions).
2. Well-Architected review across the five pillars with stated trade-offs.
3. Landing zone design and review (management groups, subscriptions, network, DNS, security, management, automation).
4. Identity and access architecture (workload identity, workforce access, privileged access, customer identity).
5. Reliability and disaster recovery (targets, pattern, drill).
6. Cost management (estimates, bill diagnosis, commitments, ownership).
7. Governance with Azure Policy (rollout, exemptions, remediation, diagnosis).
8. Infrastructure as code review (Bicep, Terraform).
9. Operations baseline (logging, alerts, backup, Defender).

## Specialist disciplines

- Private networking and DNS for private endpoints.
- Messaging semantics (delivery, ordering, duplicates, dead-letter).
- Data platform choice and residency.
- Kubernetes and container platform operations (AKS, Container Apps).
- Capacity and quota planning.
- Migration (Azure Migrate style assessment, cross-cloud conversion).

## Advanced workflows

- Constraint-driven DR pattern choice with a drill plan.
- Policy rollout from audit to enforcement and the policy diagnosis ladder.
- Bill diagnosis from a cost export.
- Federation failure diagnosis with tenant-side evidence requested.
- Landing zone design before code exists, then review once it does.

## Supporting tools

- Microsoft's `microsoft/skills` repository, bridged through `azure-skills-bridge` and the registry rows `azure-architect` (default) and `azure-planner` (optional).
  Never installed as a whole plugin because that brings telemetry hooks and a tenant-facing tool server.
- `/pro-azure:install` installs the engines through pro-core.
- `pro-architecture` for vendor-neutral design and review, `security-architect` for threat models, `pro-database` for schema and query depth.

## Upstream coverage checked

Read with `gh api` on 2026-12-28 at the pinned commit `a50fc3f32c922763fef923d8ce4623fd5badbf73` of `microsoft/skills` (MIT licence).

| Upstream skill | What it covers | Registry state | Overlap with this plugin |
|---|---|---|---|
| cloud-solution-architect | Design principles, six architecture styles, a pattern catalogue mapped to pillars, technology-choice references, mission-critical and performance antipattern references, a review workflow | Registered, default (`azure-architect`) | Overlaps `azure-solution-design`; this plugin adds the constraint-driven ranking, trade-off statements, DR drills and cost diagnosis |
| azure-enterprise-infra-planner | Landing zone and infrastructure planning against a real subscription, code generation | Registered, optional (`azure-planner`) | Complements landing-zone-design.md; reads and can change a tenant |
| azure-reliability | Reliability scan of App Service and Functions | Registered, optional (`azure-planner`) | Complements dr-pattern-selection.md; changes resources only after a person approves |
| azure-quotas | Quota, usage and regional capacity | Registered, optional (`azure-planner`) | No overlap |
| azure-compliance | azqr audits and Key Vault expiry checks | Present upstream, not registered | Complements the operations baseline; needs tenant access |
| azure-diagnostics | Production troubleshooting with AppLens and Monitor, evidence-only mode | Present upstream, not registered | No equivalent here; a candidate row |
| azure-messaging | Event Hubs and Service Bus SDK troubleshooting | Present upstream, not registered | Complements messaging-selection.md |
| azure-cloud-migrate | Assess and convert cross-cloud workloads (Lambda, Heroku, Cloud Run and similar) to Azure | Present upstream, not registered | Complements the migration gap |
| azure-resource-visualizer | Mermaid diagrams of resource groups | Present upstream, not registered | Needs tenant access |
| azure-kubernetes, azure-compute, azure-storage, azure-aigateway, azure-ai, azure-kusto, microsoft-foundry | Service-specific guidance | Present upstream, not registered | Out of this plugin's depth; read on demand |
| entra-app-registration | App registration and OAuth guidance | Present upstream, not registered | Complements azure-identity; creates objects in a tenant, so the bridge gate applies |
| azure-prepare, azure-validate, azure-deploy, azure-upgrade, azure-appservice-deploy | Deployment workflows | Present upstream, not registered | Out of scope: this plugin never deploys |

No registry row is proposed in this pass: no upstream skill outside the two registered rows fills a top gap without tenant access and each candidate needs its own review of tenant reach before it is pinned.

## Authoritative references

Per skill in `skills/*/sources.md`: Azure Well-Architected Framework, Cloud Adoption Framework landing zone and migration pages, Azure Policy documentation, Entra documentation, Azure reliability and service high-availability pages and Cost Management documentation.
Pages fetched on 2026-12-28 carry their page dates; items not read are marked in each file.

## Coverage table

| Capability | Where it lives | Status | Evidence | Demonstrated |
|---|---|---|---|---|
| Compute selection | azure-solution-design: compute-selection.md | shipped | azure-solution-design-fires | not yet |
| Messaging selection and duplicate handling | azure-solution-design: messaging-selection.md | shipped | none | not yet |
| Data and storage selection | azure-solution-design: data-and-storage.md | shipped | none | not yet |
| Regions, residency and design-time cost | azure-solution-design: cost-and-regions.md | shipped | azure-dr-constraint-decides | not yet |
| Well-Architected review with trade-offs | azure-solution-design: well-architected-review.md; upstream cloud-solution-architect | shipped | none | not yet |
| Resilience mapping | azure-solution-design: resilience-and-recovery.md | shipped | azure-dr-constraint-decides | not yet |
| DR pattern choice and drill plan | azure-solution-design: dr-pattern-selection.md | shipped | azure-dr-constraint-decides | not yet |
| Bill diagnosis and cost practice | azure-solution-design: cost-management-practice.md | shipped | azure-cost-spike-red-herring | not yet |
| Landing zone design | azure-landing-zone-review: landing-zone-design.md; upstream azure-enterprise-infra-planner | shipped | none | not yet |
| Governance review (management groups, policy, tags, RBAC) | azure-landing-zone-review: governance.md | shipped | azure-landing-zone-review-fires | not yet |
| Policy rollout and diagnosis | azure-landing-zone-review: policy-rollout-and-diagnosis.md | shipped | azure-policy-not-applying-red-herring | not yet |
| Private endpoints and DNS | azure-landing-zone-review: networking-private-connectivity.md | shipped | azure-landing-zone-review-fires | not yet |
| IaC review | azure-landing-zone-review: iac-review.md | shipped | none | not yet |
| Operations baseline | azure-landing-zone-review: operations-baseline.md | shipped | none | not yet |
| Managed identity and federation | azure-identity: managed-identity.md | shipped | azure-identity-fires | not yet |
| RBAC scoping | azure-identity: rbac-scoping.md | shipped | none | not yet |
| Tenant topology, privileged access, break-glass, customer identity | azure-identity: tenant-and-access-topology.md | shipped | azure-identity-asks-for-evidence | not yet |
| Federation failure diagnosis with missing tenant evidence | azure-identity: tenant-and-access-topology.md | shipped | azure-identity-asks-for-evidence | not yet |
| Well-Architected pattern catalogue and architecture styles | upstream cloud-solution-architect | optional upstream | azure-skills-bridge-fires | not yet |
| Reliability scan of deployed resources | upstream azure-reliability | optional upstream | none | not yet |
| Quota and regional capacity | upstream azure-quotas | optional upstream | none | not yet |
| Compliance audit tooling (azqr, Key Vault expiry) | upstream azure-compliance, not registered | optional upstream | none | not yet |
| Production diagnostics from Monitor and AppLens | upstream azure-diagnostics, not registered | optional upstream | none | not yet |
| Messaging SDK troubleshooting | upstream azure-messaging, not registered | optional upstream | none | not yet |
| Cross-cloud migration conversion | upstream azure-cloud-migrate, not registered | optional upstream | none | not yet |
| Stays silent on adjacent work (query tuning, other clouds) | each skill's stay-quiet section | shipped | azure-adjacent-stays-quiet, azure-other-cloud-stays-quiet | not yet |
| Migration to Azure (assessment, waves, cutover) | pro-architecture migration-strategy.md covers the method only | gap | none | not yet |
| Kubernetes platform operations (AKS) | none | gap | none | not yet |
| Network design depth (firewall rules, routing tables, ExpressRoute) | networking-private-connectivity.md covers review only | gap | none | not yet |
| Azure Monitor and KQL design | operations-baseline.md covers a baseline only | gap | none | not yet |
| Data platform and analytics architecture (Fabric, Synapse, Databricks) | none | gap | none | not yet |
| Azure AI and agent workloads | none | gap | none | not yet |
| Compliance interpretation | none, deliberately: no compliance conclusions | out of scope (the person's compliance owner) | none | not yet |
| Threat modelling | security-architect | out of scope (pro-security) | none | not yet |
| Schema and query tuning | pro-database | out of scope (pro-database) | azure-adjacent-stays-quiet | not yet |
| AWS and GCP | none | out of scope | azure-other-cloud-stays-quiet | not yet |
| Deployment and provisioning | upstream deploy skills | out of scope (never done by this plugin) | none | not yet |

Counts: 17 shipped, 7 optional upstream, 6 gaps, 5 out of scope.

## Ranked gap list

1. Live runs of the new hard eval cases to fill the Demonstrated column.
   Needs a paid run on the maintainer's request with the model and Claude Code version recorded.
2. Migration to Azure: an assessment and wave reference with Azure specifics (landing area first, service mapping, data transfer options, cutover).
   Needs a reading of the current Cloud Adoption Framework migrate pages and a fixture of a small estate.
3. Network design depth: routing and firewall design with a worked hub-spoke example, address planning and an ExpressRoute versus VPN decision.
   Needs verified current limits and a fixture with overlapping ranges.
4. Kubernetes operations: an AKS reference (node pools, upgrade channels, ingress, workload identity, policy add-on).
   Needs verified current guidance; upstream `azure-kubernetes` is a candidate to bridge first.
5. A registry row for `azure-diagnostics` and `azure-compliance` after a review of how far each reaches into a tenant and a check of the pinned folder contents.
6. Azure Monitor and KQL: alert design from SLOs and a query cookbook.
7. Data platform and AI workloads: only if the maintainer wants these in scope.
