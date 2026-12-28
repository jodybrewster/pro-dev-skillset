set -e
mkdir -p infra docs
cat > infra/cosmos.bicep <<'BICEP'
resource orders 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2023-04-15' = {
  name: 'larkspur/orders/orders'
  properties: {
    resource: {
      id: 'orders'
      partitionKey: { paths: [ '/status' ], kind: 'Hash' }
    }
    options: { autoscaleSettings: { maxThroughput: 10000 } }
  }
}
BICEP
cat > docs/access-patterns.md <<'MD'
# Orders access patterns
Status values: pending, paid, shipped. Most live traffic is pending.
1. Get one order by id (customer app, very frequent).
2. List a customer's orders, newest first (customer app, frequent).
3. List pending orders for a tenant for the fulfilment dashboard (frequent).
4. Update status on an order (every order, three times).
5. Nightly export of all orders by tenant (batch).
Tenants: about 400. A few large tenants produce most of the orders. Every order carries tenantId and customerId.
MD
