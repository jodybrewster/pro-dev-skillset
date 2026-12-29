# Well-Architected review as a procedure

Facts are as documented on 2026-12-28.
Verify pillar names and checklist items on the current Microsoft page before quoting an item id.

The Azure Well-Architected Framework has five pillars: reliability, security, cost optimization, operational excellence and performance efficiency.
Each pillar comes with design principles, a checklist and documented trade-offs against the other pillars.
The framework is a lens.
It does not replace the stated constraints of the workload.

## Use it as a review, not a score

1. Fix the workload boundary: what is in the review, which components, which environments.
2. Fix the targets per pillar from the person: availability, RTO, RPO, latency, budget ceiling, audit needs, release cadence.
   Mark each missing one UNSET.
3. Rank the pillars for this workload.
   A regulated payments workload and an internal batch job rank them differently.
   The ranking is a statement from the person and not from you; ask for it or show two.
4. Walk the pillars in ranked order against the files (infrastructure code, pipelines, configuration, runbooks).
5. For each finding record: pillar, evidence as `path:line`, the failure scenario, severity and the trade-off the fix creates in another pillar.
6. Close with the trade-offs the design accepts and who accepted them.

## What to look for per pillar

| Pillar | Evidence to gather | Common findings |
|---|---|---|
| Reliability | Instance counts, zone settings, health probes, timeouts and retries, backup settings, restore evidence, dependency list with SLAs and measured availability, failover time and who triggers it | Single instance on the critical path, zone redundancy off, retries without idempotency, backups never restored, a dependency outside Azure with no fallback, a target justified only by multiplying published SLAs |
| Security | Identity type per workload, network exposure, secret locations, diagnostic settings, policy | Public network access on data services, keys in settings, broad roles, no private DNS for private endpoints |
| Cost optimization | SKUs, scale rules, retention, log volume, environment copies, reservations | Production SKUs in dev, no scale-down, unbounded log retention, idle resources, no budget or alert |
| Operational excellence | Pipelines, IaC coverage, drift handling, runbooks, alerts, who is on call | Manual portal changes, no alert on the user-facing signal, no rollback path, one person holds the knowledge |
| Performance efficiency | Load data, scale limits, caching, partitioning, region placement | No load test, a single hot partition, chatty cross-region calls, autoscale tied to the wrong metric |

Deeper checks live in the sibling references: [resilience-and-recovery.md](resilience-and-recovery.md), [dr-pattern-selection.md](dr-pattern-selection.md), [cost-management-practice.md](cost-management-practice.md), [compute-selection.md](compute-selection.md) and `azure-identity` for the security pillar's identity part.

## Trade-offs between pillars

Say each one out loud, because they are the content of the review.

- Reliability against cost: zone redundancy and a second region multiply cost; the fix is to buy the tier the stated targets need.
- Security against operational excellence: private endpoints and locked-down networks add DNS and deployment work.
- Performance against cost: premium tiers and provisioned throughput cost more at idle.
- Operational excellence against speed of delivery: policy and review gates slow changes that are safe.
- Reliability against operational simplicity: multi-region designs add failover drills and data-conflict handling the team must be able to carry.

A finding that fixes one pillar and breaks the stated priority of another is not a fix.
Name the conflict and send the choice to the person.

## Output

A table of findings with the pillar, the severity and the trade-off, a list of accepted trade-offs and open decisions, a list of UNSET targets with the person who can set them and a list of what was not reviewed.
Never state a score or a maturity grade; the files do not support one.

## Upstream

The pinned `cloud-solution-architect` skill carries a review workflow, architecture styles and a pattern catalogue mapped to pillars ([../azure-skills-bridge/SKILL.md](../azure-skills-bridge/SKILL.md)).
Load it when installed and use this file for the constraint-driven ranking and the trade-off statement, which it does not cover.
