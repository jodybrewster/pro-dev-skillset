# Cost and regions

Facts are as documented on 2026-12-28.
Prices and discounts change; never state a price as fact.
Use the Azure Pricing Calculator and label every figure an estimate with its assumptions.

## Cost trade-offs without a subscription

- Consumption versus provisioned: consumption suits spiky or idle-heavy load, provisioned suits steady load.
  Find the break-even from the person's request rate and compute time, then label it an estimate.
- Reservations versus savings plans: a reservation commits to a specific resource type and size for a term for a discount.
  A savings plan commits to an hourly spend with more flexibility across services.
  Commit only to the steady baseline the team has measured; leave the variable top on pay-as-you-go.
- Dev and test: use smaller SKUs, scale to zero, auto-shutdown and any dev/test pricing offered to the person's agreement.
  Do not copy production redundancy into dev.
- Egress: data leaving a region or Azure costs money.
  Cross-region replication, cross-zone traffic and calls to the internet add up.
  Keep chatty services in one region.
- Logging: Log Analytics ingestion volume often rivals compute.
  Set sampling, retention and table plans on purpose.
- Redundancy multiplier: zone redundancy and a second region raise cost; show the delta per tier.

## Regions

- Region choice drivers: data residency, user latency, service availability, capacity and price.
- Service and SKU availability differ per region and per feature; check the products-by-region page for each chosen service before committing.
- Availability zones exist in many but not all regions; confirm.
- Paired regions are optional for design; many services support geo-redundancy beyond pairs.
- Price varies by region; compare in the calculator for the same SKU.
- Residency: backups, logs, support access and replicas can leave the region unless configured; list each.

## Estimate format

A table of line items with the unit, the assumed quantity, its source (measured or guessed) and the calculator link or note.
Total with a range, never a single figure.
