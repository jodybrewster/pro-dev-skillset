set -e
mkdir -p infra docs
cat > infra/sql.bicep <<'BICEP'
resource db 'Microsoft.Sql/servers/databases@2023-05-01-preview' = {
  name: 'larkspur/orders'
  location: 'westeurope'
  sku: { name: 'S3' }
  properties: {
    requestedBackupStorageRedundancy: 'Geo'
  }
}
resource geo 'Microsoft.Sql/servers/databases@2023-05-01-preview' = {
  name: 'larkspur-dr/orders'
  location: 'northeurope'
  properties: { createMode: 'Secondary', sourceDatabaseId: db.id }
}
BICEP
cat > docs/ops.md <<'MD'
# Operations notes
- Automated backups on, retention left at the default.
- Geo-replica in north Europe.
- Target: the business wants to lose no more than 15 minutes of orders and be back in an hour.
- Restore test: not done yet.
- On call: the platform team, no runbook.
MD
