param accountName string = 'larkspur-catalog'
param location string = resourceGroup().location

resource account 'Microsoft.DocumentDB/databaseAccounts@2024-05-15' existing = {
  name: accountName
}

resource db 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-05-15' = {
  parent: account
  name: 'catalog'
  properties: {
    resource: { id: 'catalog' }
  }
}

// Catalog cache and order status documents.
// Status values: pending, paid, shipped.
resource container 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-05-15' = {
  parent: db
  name: 'catalog-cache'
  properties: {
    resource: {
      id: 'catalog-cache'
      partitionKey: {
        paths: [ '/status' ]
        kind: 'Hash'
      }
    }
    options: {
      throughput: 10000
    }
  }
}
