# Cost levers

Nothing here contains a price or a typical saving.
Take figures from the account's cost export and the provider's current documentation.
Label estimates as estimates.

## Tagging and allocation

- Minimum tags: owner or team, environment, product or service and cost centre.
- Enforce tags in IaC and with a policy that flags untagged resources.
  Azure policy details belong to `pro-azure`.
- Use separate accounts or subscriptions per environment where practical, since that allocates by construction.
- Shared costs (network, observability, platform team) need a stated rule: even split, usage share or a fixed fee.
- Report the untagged share each month.
  It should shrink.
- Tags lag.
  A new tag key applies only from the date it is activated in many billing tools, so check the tool.

## Rightsizing evidence

- Collect utilisation for CPU, memory, disk and network over at least one full business cycle.
  Include month end or whatever peak the business has.
- Look at the high percentiles, not the average.
- Check for memory pressure before reducing memory.
- Change one step at a time and watch the SLO signals for a stated period.
- Record before and after metrics and keep the old size available for rollback.
- Kubernetes: compare requests with observed usage.
  Over-requesting wastes node capacity because requests drive scheduling.

## Autoscaling

- Scale on a metric tied to load: requests, queue depth, concurrency.
- Set the minimum from the redundancy the SLO needs and the maximum from a budget cap and downstream limits.
- Scale-down delay stops flapping and costs a little.
  Choose it from observed traffic.
- Scheduled scaling suits predictable daily and weekly patterns.
- Autoscaling a service whose downstream cannot scale only moves the failure.

## Reservations and savings plans as concepts

- A commitment trades flexibility for a lower rate over a term.
- Commit only to the steady baseline after rightsizing and removal of waste.
- Choose the type by how much flexibility is needed: a commitment tied to a size and region versus a spend-based one.
  The exact types differ by provider, so check current documentation.
- Track utilisation of the commitment.
  Unused commitment is spend with no value.
- Ask who owns the commitment when teams reorganise.
- Savings are an estimate until a full billing period confirms them.

## Egress and data transfer

- Traffic between regions, out to the internet and through NAT or gateways is often charged separately.
  Check the provider's current transfer pricing page for the specific path.
- Keep chatty services in the same zone or region where the SLO allows.
- Serve static content through a CDN and cache what can be cached.
- Compress payloads.
- Review cross-region replication and backups for the transfer they generate.

## Logging and telemetry

- Ingestion and retention are separate cost drivers.
- Drop debug logs in production or sample them.
- Set retention by need: short hot retention and archive to cheap storage for what must be kept.
- Metrics cost follows series count, so control label cardinality as in [opentelemetry.md](../reliability-and-observability/opentelemetry.md).
- Tail-sample traces to keep errors and slow requests.
- Do not cut the signals the SLIs depend on.

## Dev and test environment schedules

- Stop or scale to zero outside working hours.
- Use ephemeral environments per pull request with an expiry.
- Delete orphaned disks, snapshots, load balancers and public IPs that no resource uses.
- Smaller sizes in non-prod, with a note where behaviour differs from prod.
- A schedule needs an easy override so nobody works around it.

## Unit economics

Unit cost equals attributable cost divided by units delivered.
Choose a unit the business recognises: tenant, active user, request, document processed.
Write down:

- Numerator: which line items and which allocation rule.
- Denominator: its source and period.
- Assumptions, each with an owner who can confirm it.
- Fixed versus variable cost, since average cost per tenant misleads when most cost is fixed.

Present the result as a range with the assumptions beside it.
Never publish a unit cost without its inputs.

## Reliability check

Before recommending a saving ask: does it reduce redundancy, remove a recovery path, lengthen scaling lag or cut telemetry an SLI needs?
If so, mark the reliability cost and let the owner decide.
