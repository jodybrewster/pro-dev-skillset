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

Three different things carry an availability percentage.
Keep them apart in every answer.

| Thing | What it is | Where it comes from | What it is good for |
| --- | --- | --- | --- |
| Contractual SLA | A commitment by the provider with a remedy, usually service credits, when it is missed. It is a financial and legal term and not a promise that the service stays up. | The Microsoft SLA page for each service, with its coverage conditions | Knowing what Microsoft commits to and what a miss earns you |
| Measured availability | What your users or probes saw over a stated window | Your own monitoring, synthetic checks and incident records | The only evidence of what the workload actually delivers |
| Design target (SLO) | The target the business and the team choose for the workload | A decision, informed by the two above and by the cost of downtime | Steering design and operations |

Never write an SLA figure as if it were measured availability or as if it were the target.
Microsoft's guidance says the same: an SLA is a contractual agreement with possible financial consequences for the provider, SLOs are how an organisation judges tolerable downtime, the two are controlled independently and published SLAs should be an input to an SLO and not used as is without understanding what they cover.
It also says SLAs do not guarantee an offering as a whole, so check which operations and conditions a given SLA covers before leaning on it.

### What the product of availabilities is

For services in series on the critical path, the product of their availabilities is the expected availability under one assumption: their failures are independent.
Use the measured availability of each service where there is one and the design target where there is not.
It is an estimate and not a bound.
An SLA is a credit threshold and a service usually runs above it.
The product of the SLAs is therefore a contractual floor estimate: what the contracts commit to for the chain and not what the chain is expected to deliver.
Two serial dependencies at 99.9 percent each (measured or targeted):

| Failure relationship | Composite availability | Downtime a year (illustrative) |
| --- | --- | --- |
| Independent | 0.999 x 0.999 = 99.8001 percent (the product) | about 17.5 hours |
| Identical downtime (perfectly correlated) | 99.9 percent | 8.76 hours |
| Never down together (anti-correlated) | 99.8 percent, worse than the product | about 17.5 hours, slightly above the product's |
| Partly correlated | Anywhere between 99.8 and 99.9 percent | Between the rows above |

In general the best case for a serial chain is its weakest member and the worst case is one minus the sum of the unavailabilities.
The product sits inside that range.
These bounds are probability arithmetic and not a claim from a Microsoft page.
Microsoft's reliability-targets guidance computes composite SLOs as a product of the contributing values.
It does not say they are bounds.

So do not say "the product is an upper bound" and do not say "a target above the product is impossible".
Say what the arithmetic supports: under independent failures the contributing availabilities predict the product and a higher target needs evidence that the failures are correlated, a dependency removed from the critical path or a mechanism such as redundancy that is shown to work.
The estimate is also incomplete.
It leaves out your own code, configuration, deployments and operations, which the same guidance treats as part of the workload SLO.
It leaves out dependencies with no published SLA.

### Redundancy and failover time

The formula 1 - (1 - a)^2 for a redundant pair is the best case.
It assumes independent failures and failover that costs nothing.
Detection time and failover time count as downtime.
A pair with manual or slow failover reaches much less than the formula.

Worked example (fictional, numbers illustrative): the primary instance of a Quillmark service measures 99.9 percent, which is 8.76 hours of downtime a year.
With a standby, independent failures and instant failover the formula gives 99.9999 percent, about 32 seconds a year.
The incident history shows 4 primary failures a year.
Detection plus a manual failover runbook takes 20 minutes each time.
That is 80 minutes a year, about 99.985 percent, far from the formula's figure.
Failover that is automatic but takes 2 minutes gives 8 minutes a year.
The standby does not remove the outage.
It changes how long each outage lasts and the failover time sets the new availability.

Ask for the failover mechanism, its detection interval, its measured duration in a drill and who triggers it.
A failover that has never run counts as unproven.

### Evidence before recommending a redesign

A redesign is proposed on evidence and not on the arithmetic of published SLAs.
Collect the following or mark UNSET:

1. Measured incident history: dates, durations, what users saw and which component or change caused each.
   Compare the measured availability over a stated window to the target.
2. A dependency map of the critical path, including shared dependencies and dependencies outside Azure.
3. Failure correlation: did two components fail in the same window and for the same cause?
   Which incidents were platform events and which were your own deployments, configuration or code?
4. The cost of an hour of downtime as the business states it and the cost of the proposed redesign.

When measured availability already meets the target, a low product of SLAs (a contractual floor) is a reason to monitor and not to rebuild.
When it misses, rank the incidents by lost minutes and fix the largest contributor first.
That is often a deployment or configuration problem and not a platform SLA.

### Worked counterexample

The old guidance: "Multiply the SLAs of services in series on the critical path and treat the result as an upper bound."
A review applying it to the Quillmark order API (Front Door, Container Apps and Azure SQL, with published SLAs read from the current Microsoft pages and not quoted here) concluded that the product is below the 99.9 percent target, so 99.9 percent is unreachable and the design must be rebuilt in two regions.

Why it is wrong in four ways:

- The product is an expected value under independence.
  A product of SLAs is a contractual floor estimate.
  Neither is a ceiling.
  If the services' downtime coincides (a common cause) the real figure sits between the product and the weakest member.
- An SLA is a credit-bearing commitment and not a measurement.
  The conclusion never looked at the 12 months of measured availability, which was 99.96 percent.
- The calculation omitted the shared identity provider that every call depends on.
  It is a serial element that multiplies in and lowers the composite.
- The proposed second region has a manual failover and no drill, so its figure is its failover time and not 1 - (1 - a)^2.

The corrected review states the three figures separately: the contractual SLAs with their coverage conditions, the measured 99.96 percent over the stated window and the 99.9 percent design target.
It shows the product of the SLAs as the contractual floor estimate under independent failures, with the range up to the weakest member beside it.
It asks for the incident history, the dependency map with the identity provider on it and the cost of an hour of downtime before it recommends any redesign.
It marks the second region's availability UNKNOWN until a failover drill is timed.

## Verification

- A failover or restore has been run and timed, or the design says it has not.
- The measured restore time is separated from the estimated one.
- Runbooks name who triggers failover.
- DNS or traffic manager behaviour and TTL during failover are stated.
- Dependencies outside Azure (identity provider, payments) are on the list.
- Contractual SLA, measured availability and design target are labelled apart wherever a percentage appears.
- A redundant pair's figure includes detection and failover time and names who or what triggers failover.
