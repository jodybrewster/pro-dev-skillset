# Operations baseline checks

## Defender for Cloud

- Defender plans are enabled per resource type at subscription scope.
  Look for the plans the workload needs (servers, storage, databases, Key Vault, containers) and for a policy or template that turns them on for every new subscription.
- Contact email and alert notification configured, so an alert reaches a person.
- Continuous export or a workspace link, so findings are kept beyond the portal retention.
- Cost: a plan on a resource type with no resources costs nothing, but a plan on a large estate has a price.
  Never invent a figure; point to the current pricing page.

## Diagnostic settings and Log Analytics

- Every resource that supports it sends logs and metrics to a Log Analytics workspace or a storage account.
  Prefer a policy with deployIfNotExists to do this, because a per-resource setting is forgotten on the next resource.
- The subscription activity log needs its own diagnostic setting.
- Workspace: one central workspace for the platform, retention set on purpose, access mode and RBAC thought through, daily cap understood.
  A cap that silently stops ingestion is a risk.
- Firewall, Application Gateway and Key Vault audit logs are the first to check.
- Alerts exist for the things that hurt: failed deployments, policy non-compliance spikes, Key Vault access denied, service health.
- With private link for monitoring, check the monitor zones listed in the private endpoint DNS page.

## Key Vault and secrets

- RBAC authorization on the vault (not legacy access policies) unless the code explains why.
- Soft delete is on by default and purge protection should be on for any vault holding keys used to encrypt data.
- Public network access disabled with a private endpoint and the `privatelink.vaultcore.azure.net` zone linked.
- Secrets have expiry dates and a rotation owner.
- Apps read secrets through managed identity and a Key Vault reference.
  A connection string with a key pasted into app settings defeats the vault.
- Diagnostic logs on the vault go to Log Analytics.

## Backup and recovery configuration

- Stated recovery targets (RTO and RPO) should map to a mechanism: zone-redundant services, geo-redundant storage, backup vaults, Azure Site Recovery or a second region.
  A target with no mechanism in the code is a Major finding.
- Backup vault: soft delete and immutability set, redundancy chosen on purpose (it often cannot change after protection starts), policies attached to every protected item.
- Databases: point-in-time restore window, geo-backup or failover group when the target needs it.
- Storage: versioning, soft delete for blobs and containers, replication type (LRS, ZRS, GRS) matching the target.
- A backup that has never been restored is an unknown.
  Ask who last ran a restore test and when.
- Region pairs and data residency: a secondary region must be allowed by the location policy.

## Verification ideas

- A query for the person to run in the workspace: `AzureDiagnostics | summarize count() by ResourceType` to see which types report.
- A restore test into a scratch resource group, with the time recorded against the RTO.
