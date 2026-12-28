set -e
mkdir -p infra
cat > infra/main.bicep <<'BICEP'
param location string = 'westeurope'
param vnetName string = 'vnet-orders-prod'
param subnetName string = 'snet-data'

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'storordersprod001'
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    publicNetworkAccess: 'Enabled'
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
  }
}

resource vnet 'Microsoft.Network/virtualNetworks@2024-01-01' existing = {
  name: vnetName
}

resource blobEndpoint 'Microsoft.Network/privateEndpoints@2024-01-01' = {
  name: 'pe-storordersprod001-blob'
  location: location
  properties: {
    subnet: {
      id: '${vnet.id}/subnets/${subnetName}'
    }
    privateLinkServiceConnections: [
      {
        name: 'blob'
        properties: {
          privateLinkServiceId: storage.id
          groupIds: [
            'blob'
          ]
        }
      }
    ]
  }
}
BICEP
cat > README.md <<'MD'
# Orders platform infra
Bicep for the orders workload. Deployed from the main branch by the platform pipeline.
MD
