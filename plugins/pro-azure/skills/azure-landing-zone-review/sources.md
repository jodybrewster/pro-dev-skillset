# Sources

Pages fetched with curl on 2026-12-28.
The notes are paraphrases.
Read the page again before quoting a number or a default in a finding.

## Azure landing zone design areas, Cloud Adoption Framework

- URL: https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/landing-zone/design-areas
- Page date: 2025-09-03.
- Describes the landing zone as a set of design areas that apply whatever the deployment option: resource organization (subscription design and management group hierarchy), identity and access, network topology and connectivity, security, management, governance and compliance, platform automation and DevOps.
- States that subscription and management group decisions affect governance, operations management and adoption patterns as the environment scales.
- Used for: [governance.md](governance.md) and the area list in the skill.

## Azure Private Endpoint private DNS zone values

- URL: https://learn.microsoft.com/en-us/azure/private-link/private-endpoint-dns
- Page date: 2026-08-11.
- Lists the private DNS zone name each service type needs, for example `privatelink.blob.core.windows.net` for blob storage and `privatelink.vaultcore.azure.net` for Key Vault, with regional variants for some services.
- Notes that a network linked to a private zone can only resolve the public address of a resource of that type if the zone has a fallback to internet, otherwise the zone answers NXDOMAIN for resources that have no private endpoint record.
- Used for: [networking-private-connectivity.md](networking-private-connectivity.md).

## Overview of Azure Policy

- URL: https://learn.microsoft.com/en-us/azure/governance/policy/overview
- Page date: 2025-03-04.
- Assignments apply to a scope (management group, subscription, resource group or resource) and can exclude subscopes.
- Definitions are best created high in the hierarchy and assigned at the next child level.
- Start with audit or auditIfNotExists before an enforcing effect (deny, modify, deployIfNotExists).
- A policy assigned at a management group is evaluated only for resources at subscription or resource group level.
- Azure Policy evaluates resource state regardless of who made the change, which differs from Azure RBAC.
- Used for: [governance.md](governance.md).

## Not fetched

The Defender for Cloud, Key Vault, backup and Terraform backend notes in [operations-baseline.md](operations-baseline.md) and [iac-review.md](iac-review.md) are general practice and were not checked against a page on this date.
Check the current Learn page before turning one into a Blocker.

## Added 2026-12-28 (pages fetched on that date)

- Resource organization and subscriptions design area, including subscription vending: https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/landing-zone/design-area/resource-org-subscriptions (page date 2025-12-19).
- Hub-spoke network topology: https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/ready/azure-best-practices/hub-spoke-network-topology (page date 2026-04-10; Virtual WAN comparison not read, verify before use).
- Deny effect: https://learn.microsoft.com/en-us/azure/governance/policy/concepts/effect-deny (page date 2025-03-04): a deny blocks create or update with a 403 and marks existing matching resources non-compliant.
- Remediate non-compliant resources: https://learn.microsoft.com/en-us/azure/governance/policy/how-to/remediate-resources (page date 2025-03-04): remediation runs as the assignment's managed identity, which needs the roles the definition lists.
- Assignment structure (enforcement mode and exclusions): https://learn.microsoft.com/en-us/azure/governance/policy/concepts/assignment-structure (page date 2026-07-30).
- Exemption structure: https://learn.microsoft.com/en-us/azure/governance/policy/concepts/exemption-structure (page date 2026-07-30; exemption fields not read in detail).

Not verified: policy evaluation timing, the `indexed` mode behaviour and Virtual WAN trade-offs; check before a finding depends on them.
