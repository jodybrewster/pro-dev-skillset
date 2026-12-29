# Sources

Checked 2026-12-28.
Written in the plugin's own words; verify current limits, SKUs and prices on the pages.

- Choose an Azure compute service: https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/compute-decision-tree
- Compare Event Grid, Event Hubs and Service Bus: https://learn.microsoft.com/en-us/azure/service-bus-messaging/compare-messaging-services
- Service Bus duplicate detection: https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection
- Azure reliability overview: https://learn.microsoft.com/en-us/azure/reliability/overview
- Availability zones overview: https://learn.microsoft.com/en-us/azure/reliability/availability-zones-overview
- Paired regions: https://learn.microsoft.com/en-us/azure/reliability/regions-paired
- Azure SQL high availability and zone redundancy: https://learn.microsoft.com/en-us/azure/azure-sql/database/high-availability-sla-local-zone-redundancy
- Azure Pricing Calculator: https://azure.microsoft.com/en-us/pricing/calculator/

## Added 2026-12-28 (pages fetched on that date)

- Azure Well-Architected Framework pillars: https://learn.microsoft.com/en-us/azure/well-architected/pillars (page date 2025-01-22).
- Architecture strategies for disaster recovery, RE:09, deployment pattern definitions: https://learn.microsoft.com/en-us/azure/well-architected/reliability/disaster-recovery (page date 2025-11-19).
- Azure SQL failover groups: https://learn.microsoft.com/en-us/azure/azure-sql/database/failover-group-sql-db (page date 2026-01-29).
- Cosmos DB high availability and service-managed failover: https://learn.microsoft.com/en-us/azure/cosmos-db/high-availability (page date 2026-05-06).
- Azure reliability guidance overview: https://learn.microsoft.com/en-us/azure/reliability/reliability-guidance-overview (page date 2026-11-24).
- Front Door overview: https://learn.microsoft.com/en-us/azure/frontdoor/front-door-overview (page date 2026-08-28; health probe and failover details not read, verify before use).
- Cost Management best practices: https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/cost-mgt-best-practices (page date 2025-07-09).
- Budgets tutorial: https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets (page date 2025-06-26; contents not read beyond the title).
- Azure Monitor Logs cost: https://learn.microsoft.com/en-us/azure/azure-monitor/logs/cost-logs (page date 2026-09-02).

## Added 2026-12-29 (composite availability)

- Architecture strategies for defining reliability targets, RE:04: https://learn.microsoft.com/en-us/azure/well-architected/reliability/metrics (page date 2026-12-21; read in full).
  Supports: SLA as a contractual agreement with possible financial consequences, SLO as the target an organisation sets and controls independently of the SLA, SLAs not guaranteeing an offering as a whole and not to be used as is, composite SLO computed as a product of contributing values, adding your own code, configuration and operations to the composite, including shared platform components and external services when they affect the customer experience and the service credit procedure as the SLA's enforcement.
  It does not say the product is a bound and does not discuss correlation or failover time.
- Service Level Agreements for Online Services (Microsoft licensing): https://www.microsoft.com/licensing/docs/view/Service-Level-Agreements-SLA-for-Online-Services (the fetched page is an index and describes the SLAs as commitments for uptime and connectivity; the SLA terms and credit tiers are in the downloadable document, not read).
- Azure reliability guides by service: https://learn.microsoft.com/en-us/azure/reliability/overview-reliability-guidance (page date 2026-12-03; each guide has an SLA section, none read for a specific figure).

Not verified against a Microsoft page: the bounds on a serial chain (best case the weakest member, worst case one minus the sum of unavailabilities) and the redundant-pair formula 1 - (1 - a)^2.
They are standard probability arithmetic and carry the independence assumption stated in the reference.
All example figures in the reference are fictional or illustrative; no service SLA percentage is quoted from memory.

Not verified: reservation and savings plan terms, Log Analytics table plan names and Azure SQL grace period defaults.
