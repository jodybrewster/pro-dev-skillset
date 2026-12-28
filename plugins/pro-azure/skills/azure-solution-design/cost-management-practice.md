# Cost management practice

Facts are as documented on 2026-12-28.
Never state a price or a saving as fact.
Use the person's cost exports and the Azure Pricing Calculator and label every figure with its source and date.
[cost-and-regions.md](cost-and-regions.md) covers design-time trade-offs.
This file covers diagnosing a bill and setting up the practice that keeps it understood.

## Diagnosing a bill that moved

Gather before concluding:

1. A cost export (Cost Management export or portal download) for the period before and after the change, grouped by service, resource, meter and tag.
2. The date the change began, to the day.
3. Deployments, scale-rule changes and configuration changes near that date.
4. The unit that should drive cost (orders, users, gigabytes) for the same periods, so a rise caused by growth is not read as waste.

Procedure:

- Compute the change per service and rank by absolute difference.
  Work the largest contributors first, whatever the team suspects.
- Within the top service find the meter and the resource that moved.
- Match the start date to a change.
- Separate quantity effects (more units) from rate effects (a different SKU or lost discount).
- State the confidence: confirmed from the export, likely, unconfirmed.

Do not accept the team's suspect as the cause until the export shows it moved.
A service the team distrusts is often small in the export.
Log Analytics ingestion, data egress, premium tiers left running and non-production copies are common causes to check against the data; they are not conclusions in advance.

## Monitoring spend

- Log Analytics bills by ingested volume and retention per workspace (check the current plan options for lower-cost table plans); a verbose logging change can dominate a bill.
  Find the table and the source resource with the highest volume, then ask what the data is used for.
- Application Insights sampling and workspace-based configuration affect volume.
- Diagnostic settings that send every category to a workspace multiply volume across resources.

## The practice

- Ownership: every subscription and resource group has a named cost owner as a role; tags carry cost centre, owner, environment and workload, enforced by policy ([../azure-landing-zone-review/governance.md](../azure-landing-zone-review/governance.md)).
- Visibility: budgets at subscription or resource group scope with alerts to the owner, plus anomaly alerts where available; check the current Cost Management feature list.
- Review cadence: a monthly review of the largest movers and a quarterly one of commitments.
- Commitments: reservations and savings plans only for the measured steady baseline; check utilisation reports and the exchange or cancellation terms on the current pages before buying.
- Unit economics: cost per business unit (per order, per tenant) gives a rise a meaning; a bill that doubles while orders triple is not waste.
- Rightsizing: use utilisation data over a period that covers the peak, not a day.
- Non-production: auto-shutdown, smaller SKUs, scale to zero where the service allows it and expiry tags for sandboxes.

## Showback and chargeback

Showback reports cost to the owner without moving money.
Chargeback moves it.
Start with showback; chargeback needs agreed allocation rules for shared services (hub networking, monitoring) and the owner's agreement before it changes behaviour.

## Failure modes

- Cutting a service that is small in the export while the large one grows.
- Buying a commitment on a baseline that was never measured.
- A budget alert that goes to a mailbox nobody reads.
- Tags absent on the resources that cost most.
- Treating a one-off (a migration, a load test) as a trend.

## Output

A ranked table of movers with export evidence, the confirmed or likely cause with confidence, the questions that remain, the first actions in order of size and reversibility and the practice gaps (ownership, tags, budgets, cadence).
