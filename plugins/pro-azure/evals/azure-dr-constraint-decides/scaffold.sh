set -e
mkdir -p docs infra
cat > docs/requirements.md <<'MD'
# Quillmark order platform - recovery requirements (fictional)
Business-stated targets: RPO 15 minutes, RTO 4 hours, for a regional outage. Availability inside a region: 99.9 percent.
Residency: customer data must stay in EU regions. Allowed: West Europe, North Europe.
Budget: run cost may rise by at most 40 percent over today's single-region cost (stated by the product owner, dated 2026-12-01).
Team: four engineers, one on call per week, no experience with multi-region failover.
Today: one region (West Europe), no zone redundancy, Azure SQL, Service Bus Standard, Container Apps, Blob storage.
Backups: Azure SQL automated backups with point-in-time restore, restore never timed.
MD
cat > infra/main.bicep <<'BICEP'
param location string = 'westeurope'
resource sql 'Microsoft.Sql/servers@2023-08-01-preview' existing = { name: 'sql-quillmark-prod' }
// zoneRedundant is not set on the database; Service Bus namespace is Standard tier
BICEP
