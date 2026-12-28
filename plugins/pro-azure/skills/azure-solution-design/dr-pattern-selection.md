# Disaster recovery pattern selection

Facts are as documented on 2026-12-28.
Failover behaviour differs per service, tier and region; verify each on current Microsoft pages and prove it with a drill.
[resilience-and-recovery.md](resilience-and-recovery.md) maps targets to features.
This file chooses a pattern and plans the exercise.

## Start from the business

1. Record RTO, RPO and the scenario they cover (zone loss, regional loss, corruption, operator error, ransomware).
   They are different problems; replication handles the first two and does not handle the last three.
2. Record the cost of an hour of outage and of a unit of data loss as the business states them.
   When missing, ask.
3. Classify components: which ones the critical path needs for the stated RTO and which can recover later.
   A shared identity provider or payment gateway outside the region is a dependency whose recovery you do not control.

## Patterns

The Well-Architected disaster recovery guidance names cold and warm active-passive standby; pilot light is a common variant between them and active-active is the other end of the range.
The table adds the decision signals.

| Pattern | Secondary region holds | Typical RTO range | Typical RPO source | Choose when | Cost and burden |
|---|---|---|---|---|---|
| Backup and restore (cold) | Backups only | Hours to days | Backup frequency | Low criticality, tolerant business, restore rehearsed | Lowest; restore time depends on data size and quota in the target region |
| Active-passive cold standby | Nothing running until a disaster | Hours | Replication or backup lag | Moderate criticality, infrastructure as code is reliable | Low run cost; deployment during a disaster is the risk |
| Active-passive pilot light | Data replicated, compute minimal or off until failover | Tens of minutes to hours | Replication lag | RTO of hours with continuous replication and a rehearsed scale-up | Low to moderate; the replicated database is usually sized like the primary and scale-up must be rehearsed |
| Active-passive warm standby | Reduced-capacity copy running | Minutes to an hour | Replication lag | Tight RTO with a budget that rules out full duplication | Moderate; capacity must scale up during failover |
| Active-active | Full capacity serving traffic | Near zero for a regional loss | Near zero only with synchronous or conflict-free designs | Stated business loss that justifies the cost and a team that can run it | Highest; data conflict handling, twice the deployments |

RTO and RPO ranges are orientation, not commitments.
Each service has its own mechanics; measure.

## Data tier mechanics to check per service

- Azure SQL failover groups: failover can be manual or automatic after a grace period; the grace period trades data loss against waiting for a transient outage.
  Read the current page for the supported settings.
- Cosmos DB: single-write with multiple read regions can use service-managed failover; with strong consistency a failover loses no data and with weaker levels unreplicated writes can be lost.
  Multi-region writes change the conflict model and need a conflict resolution policy.
- Storage: choose the redundancy that matches the scenario (zone-redundant for a zone loss, geo-redundant for a region loss) and note that a customer-initiated failover has a data-loss window and changes the account's redundancy afterwards.
- Service Bus and Event Hubs: geo-replication or geo-disaster-recovery features differ in what they copy (metadata, data) and in how consumers reconnect.
  Check what happens to in-flight messages.
- Key Vault, secrets and certificates: confirm how the secondary region gets them and who rotates them after failover.
- Container images and artefacts: a replicated registry or the images are not available in the secondary region.

## Traffic and identity

- Traffic steering (a global load balancer or DNS with health probes) decides who triggers failover: automatic on probe failure or a person.
  State which and the DNS time to live or probe interval that bounds the RTO.
- Test that the secondary region's identity, DNS and private connectivity work without the primary.
  A secondary that needs a primary-region private DNS zone is not independent.

## Failure modes to look for

- The plan assumes replication protects against corruption or deletion.
- Capacity or quota in the secondary region was never checked for a scale-up during failover.
- The runbook needs a person who is on the failed side.
- Failback was never designed; data written in the secondary needs to return.
- The drill ran against a copy and not against the production configuration.
- A dependency in another cloud or SaaS has no stated recovery.

## The exercise

A recovery plan is a hypothesis until a drill runs.
Plan the drill as: scope, success measure (timed RTO and measured data loss), who triggers, rollback of the drill and what the drill is allowed to touch.
Record the measured numbers beside the targets.
When no drill has run, say the achievable RTO is UNKNOWN and the design is unproven.

## Output

The chosen pattern with the stated reason tied to RTO, RPO and budget, the rejected patterns with reasons, per-component recovery mechanics with sources, the dependency list, the drill plan and the cost multiplier as an estimate with assumptions.
