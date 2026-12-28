# Resilience and recovery

Facts are as documented on 2026-12-28.
Verify SLAs, supported redundancy per service and region availability on current Microsoft pages.

## Targets first

Record availability, RTO and RPO as given.
A missing one is UNSET.
With RTO or RPO UNSET, present two tiers and ask the business which loss is acceptable.
Never pick a number to fill the gap.

## Mapping from targets to options

- Instance or node failure: two or more instances, health probes, restart policy.
- Datacentre failure inside a region: zone-redundant deployment (availability zones).
  Most managed services offer a zone-redundant setting; confirm it per service, tier and region.
- Accidental deletion or corruption: backup with point-in-time restore, soft delete and versioning.
  Replication copies a bad write; only backup recovers it.
- Regional outage, RPO of minutes and RTO of minutes to an hour: active/passive in a second region with data replication (failover groups, geo-replication, GZRS) and a rehearsed failover.
- Regional outage, RPO near zero: synchronous or multi-write designs with conflict handling.
  Costly and complex; justify with a stated business loss.
- VMs: Azure Site Recovery replicates to another region; RPO and RTO depend on the replication and your recovery plan, so test one.
- Region pairs: a pair is a Microsoft relationship for sequential updates and some replication defaults.
  It is not a recovery design; many regions have no pair and use zones.

## Composite availability

Multiply the SLAs of services in series on the critical path and treat the result as an upper bound.
Check each SLA on the current Microsoft SLA page.
A design that needs a target above that product must remove a dependency from the critical path (queue it, cache it or degrade).

## Verification

- A failover or restore has been run and timed, or the design says it has not.
- The measured restore time is separated from the estimated one.
- Runbooks name who triggers failover.
- DNS or traffic manager behaviour and TTL during failover are stated.
- Dependencies outside Azure (identity provider, payments) are on the list.
